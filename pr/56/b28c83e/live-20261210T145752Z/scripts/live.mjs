import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');

const [origin, out] = process.argv.slice(2);
const shots = `${out}/captures`;
mkdirSync(shots, { recursive: true });
const results = { origin, captures: [], fonts: {}, focus: {}, sizes: {}, order: {}, errors: [] };
const log = (line) => console.log(line);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const requests = [];
context.on('request', (request) => requests.push({ url: request.url(), type: request.resourceType() }));
page.on('response', (response) => {
  if (response.status() >= 400)
    results.errors.push(`http ${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`);
});
page.on('pageerror', (error) => results.errors.push(`pageerror ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') results.errors.push(`console ${message.text()}`);
});

const header = page.getByRole('banner');
const settle = async () => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
};

async function setLanguage(lang) {
  await header.locator(`button[lang="${lang}"]`).click();
  await page.waitForFunction((want) => document.documentElement.lang === want, lang);
}

async function captureAll(name, ready) {
  for (const lang of ['en', 'vi']) {
    await setLanguage(lang);
    await ready();
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await settle();
        const path = `${shots}/${name}-${width}-${scheme}-${lang}.png`;
        await page.screenshot({ path, fullPage: true });
        results.captures.push(path);
        if (lang === 'en' && name === 'menu')
          await header.screenshot({ path: `${shots}/header-${name}-${width}-${scheme}-${lang}.png` });
      }
    }
    await fontFamilies(name, lang);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await setLanguage('en');
}

async function fontFamilies(name, lang) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const familiesOf = async (selector) => {
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
    const families = {};
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      for (const font of fonts)
        families[`${font.familyName}${font.isCustomFont ? '' : ' (system)'}`] =
          (families[`${font.familyName}${font.isCustomFont ? '' : ' (system)'}`] ?? 0) + font.glyphCount;
    }
    return families;
  };
  results.fonts[`${name}-${lang}`] = {
    h1: await familiesOf('h1'),
    bodyText: await familiesOf('main p'),
    wholePage: await familiesOf('body *'),
  };
  await cdp.detach();
}

async function tabThroughHeader(label) {
  await page.goto(`${origin}/`);
  await page.getByTestId('product-card').first().waitFor();
  await settle();
  const visited = [];
  for (let step = 0; step < 14; step += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return {
        inHeader: Boolean(element.closest('header')),
        skipLink: element.getAttribute('href') === '#main',
        name: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().replace(/\s+/g, ' '),
        tag: element.tagName.toLowerCase(),
        focusVisible: element.matches(':focus-visible'),
        outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} offset ${style.outlineOffset}`,
        box: { x: box.x, y: box.y, width: box.width, height: box.height },
      };
    });
    if (!focused || (!focused.inHeader && !focused.skipLink)) break;
    const pad = 10;
    await page.screenshot({
      path: `${shots}/focus-${label}-${String(step).padStart(2, '0')}.png`,
      clip: {
        x: Math.max(0, focused.box.x - pad),
        y: Math.max(0, focused.box.y - pad),
        width: focused.box.width + pad * 2,
        height: focused.box.height + pad * 2,
      },
    });
    visited.push(focused);
  }
  results.focus[label] = visited;
}

async function headerSizes(label) {
  await page.setViewportSize({ width: 390, height: 844 });
  await settle();
  results.sizes[label] = await header.locator('a, button').evaluateAll((controls) =>
    controls.map((control) => {
      const box = control.getBoundingClientRect();
      return {
        name: control.textContent.trim().replace(/\s+/g, ' '),
        width: Math.round(box.width * 100) / 100,
        height: Math.round(box.height * 100) / 100,
      };
    }),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
}

await page.goto(`${origin}/`);
await page.getByTestId('product-card').first().waitFor();
await setLanguage('en');
log('signed out: menu');
await captureAll('menu', () => page.getByTestId('product-card').first().waitFor());

log('signed out: builder');
await header.getByRole('link', { name: 'Build a bowl' }).click();
await captureAll('builder', () => page.locator('li[data-slug]').first().waitFor());

log('signed out: focus and sizes on /');
await header.getByRole('link', { name: 'Poke Life' }).click();
await page.getByTestId('product-card').first().waitFor();
for (const width of [390, 1440]) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await tabThroughHeader(`signed-out-${width}`);
}
await headerSizes('signed-out-390');

log('Try the demo');
const started = page.waitForResponse(
  (response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/demo/sandboxes',
);
await page.getByRole('button', { name: 'Try the demo' }).click();
results.demoStatus = (await started).status();
await page.getByTestId('current-user').waitFor();

log('signed in: orders');
await header.getByRole('link', { name: 'Orders' }).click();
await page.waitForURL('**/orders');
await captureAll('orders', () => page.locator('main h1').waitFor());

log('signed in: focus and sizes on /');
await header.getByRole('link', { name: 'Poke Life' }).click();
await page.getByTestId('product-card').first().waitFor();
for (const width of [390, 1440]) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await tabThroughHeader(`signed-in-${width}`);
}
await headerSizes('signed-in-390');

log('cash order');
await header.getByRole('link', { name: 'Build a bowl' }).click();
for (const slug of ['rice', 'salmon', 'edamame', 'shoyu'])
  await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
results.order.summary = (await page.getByTestId('bowl-summary').innerText()).replace(/\s+/g, ' ');
for (const width of [390, 1440]) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await settle();
  await header.screenshot({ path: `${shots}/header-with-bowl-${width}-light-en.png` });
}
await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
await page.waitForURL('**/cart');
results.order.cartCount = await page.getByTestId('cart-count').innerText();
await page.getByRole('link', { name: 'Checkout', exact: true }).click();
await page.getByLabel('Cash on delivery').check();
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
const orderId = /([0-9a-f-]{36})$/.exec(new URL(page.url()).pathname)?.[1];
const placed = page.getByTestId('order-placed');
results.order.placedPage = {
  url: new URL(page.url()).pathname,
  dataStatus: await placed.getAttribute('data-status'),
  text: (await placed.innerText()).replace(/\s+/g, ' ').slice(0, 300),
};
await settle();
await page.screenshot({ path: `${shots}/order-placed-1440-light-en.png`, fullPage: true });
await page.goto(`${origin}/orders/${orderId}`);
await page.locator('main h1').waitFor();
await page.getByText('Placed', { exact: true }).first().waitFor();
results.order.detail = {
  url: new URL(page.url()).pathname,
  placedShown: await page.getByText('Placed', { exact: true }).first().isVisible(),
};
for (const width of [390, 1440]) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await settle();
  await page.screenshot({ path: `${shots}/order-detail-${width}-light-en.png`, fullPage: true });
}

const webOrigin = new URL(origin).origin;
const fontRequests = requests.filter((request) => request.type === 'font' || /\.(woff2?|ttf|otf)(\?|$)/.test(request.url));
results.fontRequests = [...new Set(fontRequests.map((request) => request.url))].sort();
results.fontRequestsOffOrigin = fontRequests.filter((request) => {
  const url = new URL(request.url);
  return url.origin !== webOrigin || !url.pathname.startsWith('/fonts/');
});
results.requestOrigins = [...new Set(requests.map((request) => new URL(request.url).origin))].sort();

writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
await browser.close();
log(`captures ${results.captures.length}, errors ${results.errors.length}`);
