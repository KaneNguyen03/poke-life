import { CAPS, capture, chromium, pageMetrics, save, setLang, setState, step } from './lib.mjs';

const BASE = process.env.BASE;
const LONG = 'Nguyễn Thị Minh Khai';
const WIDTHS = [390, 1440];
const SCHEMES = ['light', 'dark'];
const LANGS = ['en', 'vi'];
const TEXT_WIDTHS = [320, 340, 360, 375, 390];
const TEXT_SIZES = ['100%', '150%', '175%', '200%'];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
});

async function buildReferenceBowl() {
  const add = (slug) => page.locator(`li[data-slug="${slug}"] [data-action="add"]`).click();
  const more = (slug) => page.locator(`li[data-slug="${slug}"] [data-action="increment"]`).click();
  await page.locator('[data-category]').first().waitFor();
  await add('brown-rice');
  await add('salmon');
  await more('salmon');
  await add('edamame');
  await add('avocado');
  await add('cucumber');
  await more('cucumber');
  await more('cucumber');
  await add('spicy-mayo');
  await add('crispy-onion');
}

async function summary() {
  const s = page.getByTestId('bowl-summary');
  const cucumber = page.locator('li[data-slug="cucumber"]');
  return {
    kcal: await s.locator('[data-field="kcal"]').textContent(),
    price: await s.locator('[data-field="price"]').textContent(),
    cucumberPlusDisabled: await cucumber.locator('[data-action="increment"]').isDisabled(),
    cucumberText: (await cucumber.textContent()).replace(/\s+/g, ' '),
    maxPill: await cucumber.getByText('Max 3', { exact: true }).isVisible(),
  };
}

async function textCells(label) {
  const cells = [];
  for (const lang of LANGS) {
    await setLang(page, lang);
    for (const width of TEXT_WIDTHS) {
      await page.setViewportSize({ width, height: 844 });
      for (const size of TEXT_SIZES) {
        await page.evaluate((s) => {
          document.documentElement.style.fontSize = s;
        }, size);
        await page.waitForTimeout(60);
        const m = await page.evaluate(() => {
          const over = [...document.querySelectorAll('body *')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 1 && r.right > window.innerWidth + 1;
            })
            .slice(0, 4)
            .map((el) => `${el.tagName}.${String(el.className).slice(0, 40)} right=${Math.round(el.getBoundingClientRect().right)}`);
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            over,
          };
        });
        cells.push({ page: label, lang, width, size, sideways: m.scrollWidth > m.innerWidth, ...m });
      }
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await setLang(page, 'en');
  return { total: cells.length, failing: cells.filter((c) => c.sideways), cells };
}

const styleOf = (locator, props) =>
  locator.evaluate(
    (el, ps) => Object.fromEntries(ps.map((p) => [p, getComputedStyle(el)[p]])),
    props,
  );

async function shadows(entries) {
  const out = {};
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(100);
    const vars = await page.evaluate(() => {
      const r = getComputedStyle(document.documentElement);
      return Object.fromEntries(
        ['--shadow-sm', '--shadow-md', '--shadow-lg', '--shadow-bar', '--shadow-photo'].map((v) => [v, r.getPropertyValue(v).trim()]),
      );
    });
    const found = {};
    for (const [name, locator] of entries) {
      found[name] = (await locator.count()) ? (await styleOf(locator.first(), ['boxShadow'])).boxShadow : 'absent';
    }
    out[scheme] = { vars, found };
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return out;
}

async function motion(entries) {
  const out = {};
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.waitForTimeout(50);
    out[reducedMotion] = {};
    for (const [name, locator] of entries)
      out[reducedMotion][name] = await styleOf(locator.first(), ['transitionDuration', 'transitionProperty']);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  return out;
}

async function tabWalk(barSelector) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.activeElement?.blur();
  });
  await page.locator('body').focus();
  const stops = [];
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate((sel) => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      const bar = sel ? document.querySelector(sel) : null;
      const b = bar?.getBoundingClientRect();
      const inBar = bar ? bar.contains(el) : false;
      const s = getComputedStyle(el);
      return {
        name: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        barTop: b ? Math.round(b.top) : null,
        inBar,
        covered: Boolean(b) && !inBar && r.bottom > b.top + 0.5 && r.top < b.bottom,
        offscreen: r.bottom > window.innerHeight + 0.5 || r.top < -0.5,
        outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`,
      };
    }, barSelector);
    if (!info) break;
    if (stops.length && stops[0].name === info.name && stops[0].top === info.top && i > 3) break;
    stops.push(info);
  }
  return {
    stops: stops.length,
    covered: stops.filter((s) => s.covered),
    offscreen: stops.filter((s) => s.offscreen),
    noRing: stops.filter((s) => !s.outline.startsWith('solid 3px')),
    all: stops,
  };
}

const headerReport = () =>
  page.getByRole('banner').evaluate((banner) => {
    const els = [...banner.querySelectorAll('a, button, [data-testid="current-user"], span')]
      .map((el) => ({ el, r: el.getBoundingClientRect(), s: getComputedStyle(el) }))
      .filter(({ r, s }) => r.width > 1 && r.height > 1 && s.visibility !== 'hidden');
    const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const controls = els.filter(({ el }) => el.matches('a, button, [data-testid="current-user"]') || el.className.includes?.('rounded-full border border-line bg-surface-muted'));
    const centres = controls.map(({ r }) => Math.round((r.top + r.bottom) / 2));
    const rows = [];
    for (const c of centres.sort((a, b) => a - b)) if (!rows.length || c - rows.at(-1) > 12) rows.push(c);
    const overlaps = [];
    for (let i = 0; i < els.length; i++)
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i], b = els[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (x > 1 && y > 1) overlaps.push(`${name(a.el)} [${a.el.tagName}] / ${name(b.el)} [${b.el.tagName}] ${Math.round(x)}x${Math.round(y)}`);
      }
    const user = banner.querySelector('[data-testid="current-user"]');
    const ur = user?.getBoundingClientRect();
    return {
      width: window.innerWidth,
      headerHeight: Math.round(banner.getBoundingClientRect().height),
      rows: rows.length,
      overlaps,
      pastEdge: els.filter(({ r }) => r.right > window.innerWidth + 1 || r.left < -1).map(({ el }) => name(el)),
      user: user
        ? {
            text: user.textContent,
            width: Math.round(ur.width * 10) / 10,
            truncated: user.scrollWidth > user.clientWidth,
            textOverflow: getComputedStyle(user).textOverflow,
            whiteSpace: getComputedStyle(user).whiteSpace,
          }
        : null,
      hasEmail: /@/.test(banner.textContent),
      text: banner.textContent.replace(/\s+/g, ' ').trim(),
    };
  });

async function headerSweep(tag, widths) {
  const out = [];
  for (const lang of LANGS) {
    await setLang(page, lang);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(80);
      const r = await headerReport();
      out.push({ tag, lang, ...r });
      if ([1200, 1240, 1440, 1100, 390, 320].includes(width))
        await page.getByRole('banner').screenshot({ path: `${CAPS}/header-${tag}-${width}-${lang}.png` });
    }
  }
  await setLang(page, 'en');
  return out;
}

const HEADER_WIDTHS = [320, 340, 360, 375, 390, 1024, 1100, 1150, 1199, 1200, 1240, 1440];

// 01: the reference bowl, signed out
await page.goto('/build');
await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
await step('01-reference-bowl', async () => {
  await buildReferenceBowl();
  return summary();
});

// 02: builder at 390: targets, main action, tab walk, motion
await step('02-builder-390', async () => {
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  const metrics = await pageMetrics(page);
  const tab = await tabWalk('[data-testid="bowl-summary"]');
  const html = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom);
  const bar = await page.getByTestId('bowl-summary').evaluate((el) => Math.round(el.getBoundingClientRect().height));
  await page.emulateMedia({ colorScheme: 'dark' });
  const tabDark = await tabWalk('[data-testid="bowl-summary"]');
  await page.emulateMedia({ colorScheme: 'light' });
  const mot = await motion([
    ['ingredient card', page.locator('li[data-slug="rice"]')],
    ['Add button', page.locator('li[data-slug="rice"] [data-action="add"]')],
    ['stepper +', page.locator('li[data-slug="salmon"] [data-action="increment"]')],
    ['Add to cart', page.locator('[data-testid="bowl-summary"] [data-action="add-to-cart"]')],
  ]);
  return { metrics, scrollPaddingBottom: html, barHeight: bar, tab, tabDarkNoRing: tabDark.noRing, tabDarkCovered: tabDark.covered, motion: mot };
});

// 03: builder at 200 % text at 390: bar height vs scroll padding; tab walk
await step('03-builder-390-200pct', async () => {
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.waitForTimeout(100);
  const spb = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom);
  const bar = await page.getByTestId('bowl-summary').evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const tab = await tabWalk('[data-testid="bowl-summary"]');
  const stepper = await page.locator('li[data-slug="salmon"] [data-action="increment"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const before = getComputedStyle(el, '::before');
    const count = el.parentElement.querySelector('[data-field="portions"]');
    return { w: r.width, h: r.height, icon: `${before.width}x${before.height}`, countFont: getComputedStyle(count).fontSize, countBox: count.getBoundingClientRect().width };
  });
  await page.locator('li[data-slug="salmon"]').screenshot({ path: `${CAPS}/build-390-200pct-salmon-card.png` });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  return { scrollPaddingBottom: spb, barHeight: bar, tabStops: tab.stops, covered: tab.covered, offscreen: tab.offscreen.length, stepper };
});

// 04: builder at 1440: grid row heights, shadows, contrast inputs
await step('04-builder-1440', async () => {
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('[data-category] ul')].map((ul) =>
      [...ul.children].map((li) => ({
        slug: li.dataset.slug,
        selected: li.className.includes('bg-brand-soft'),
        h: Math.round(li.getBoundingClientRect().height),
        top: Math.round(li.getBoundingClientRect().top),
        contentBottom: Math.round(Math.max(...[...li.children].map((c) => c.getBoundingClientRect().bottom)) - li.getBoundingClientRect().top),
      })),
    ),
  );
  const metrics = await pageMetrics(page);
  const sh = await shadows([
    ['ingredient selected', page.locator('li[data-slug="salmon"]')],
    ['ingredient unselected', page.locator('li[data-slug="rice"]')],
    ['summary card', page.getByTestId('bowl-summary')],
    ['start-from button', page.locator('[data-action="start-from"]')],
    ['rice disc', page.locator('li[data-slug="rice"] > span').first()],
    ['tofu disc', page.locator('li[data-slug="tofu"] > span').first()],
  ]);
  return { rows, metrics, shadows: sh };
});

// 05: colours for contrast, light and dark
await step('05-builder-colours', async () => {
  const out = {};
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(100);
    out[scheme] = await page.evaluate(() => {
      const cs = (el, pseudo) => getComputedStyle(el, pseudo);
      const q = (s) => document.querySelector(s);
      const selected = q('li[data-slug="salmon"]');
      const unselected = q('li[data-slug="rice"]');
      const max = [...q('li[data-slug="cucumber"]').querySelectorAll('span')].find((s) => s.textContent === 'Max 3');
      const diet = [...q('li[data-slug="salmon"]').querySelectorAll('span')].find((s) => s.textContent === 'Seafood');
      const dietUnsel = [...unselected.querySelectorAll('span')].find((s) => s.textContent === 'Vegan');
      const price = q('[data-testid="bowl-summary"] [data-field="price"]');
      const kcal = q('[data-testid="bowl-summary"] [data-field="kcal"]');
      const summ = q('[data-testid="bowl-summary"]');
      const minus = q('li[data-slug="brown-rice"] [data-action="decrement"]');
      const plusMax = q('li[data-slug="cucumber"] [data-action="increment"]');
      const name = selected.querySelector('[data-field="name"]');
      const meta = name.nextElementSibling;
      const riceDisc = unselected.firstElementChild;
      const tofuDisc = q('li[data-slug="tofu"]').firstElementChild;
      const discInner = (d) => d.querySelector('*');
      return {
        selected: { bg: cs(selected).backgroundColor, border: `${cs(selected).borderTopWidth} ${cs(selected).borderTopColor}`, name: cs(name).color, meta: cs(meta).color },
        unselected: { bg: cs(unselected).backgroundColor, border: `${cs(unselected).borderTopWidth} ${cs(unselected).borderTopColor}` },
        max: max ? { bg: cs(max).backgroundColor, fg: cs(max).color, icon: cs(max, '::before').backgroundColor } : null,
        dietSelected: diet ? { bg: cs(diet).backgroundColor, fg: cs(diet).color } : null,
        dietUnselected: dietUnsel ? { bg: cs(dietUnsel).backgroundColor, fg: cs(dietUnsel).color } : null,
        summary: { bg: cs(summ).backgroundColor, price: cs(price).color, kcal: cs(kcal).color, flame: cs(kcal, '::before').backgroundColor },
        minusDisabled: { disabled: minus.disabled, opacity: cs(minus).opacity, border: `${cs(minus).borderTopStyle} ${cs(minus).borderTopColor}`, icon: cs(minus, '::before').backgroundColor, bg: cs(minus).backgroundColor },
        plusMax: { disabled: plusMax.disabled, opacity: cs(plusMax).opacity, border: `${cs(plusMax).borderTopStyle}` },
        riceDisc: { ring: cs(riceDisc).boxShadow, inner: discInner(riceDisc) ? cs(discInner(riceDisc)).backgroundColor : null, card: cs(unselected).backgroundColor },
        tofuDisc: { ring: cs(tofuDisc).boxShadow, inner: discInner(tofuDisc) ? cs(discInner(tofuDisc)).backgroundColor : null },
      };
    });
  }
  await page.emulateMedia({ colorScheme: 'light' });
  return out;
});

// 06: builder captures, 8 states + first screen
await step('06-builder-captures', async () => {
  for (const width of WIDTHS)
    for (const scheme of SCHEMES)
      for (const lang of LANGS) {
        await setState(page, { width, scheme, lang });
        await capture(page, `build-${width}-${scheme}-${lang}`);
      }
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  await capture(page, 'build-390-light-en-first-screen', false);
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  await page.locator('[data-category="TOPPING"]').scrollIntoViewIfNeeded();
  await page.locator('[data-category="TOPPING"]').screenshot({ path: `${CAPS}/build-1440-light-en-toppings.png` });
  return 'ok';
});

// 07: builder large text, signed out
await step('07-text-build-signed-out', () => textCells('/build'));

// 08: add the bowl, then Classic Salmon
await step('08-cart-two-lines', async () => {
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  await page.getByTestId('bowl-summary').getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.goto('/');
  await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
  const count = await page.getByTestId('cart-count').textContent();
  await page.goto('/cart');
  await page.getByTestId('cart-line').nth(1).waitFor();
  const lines = await page.getByTestId('cart-line').evaluateAll((ls) =>
    ls.map((l) => l.querySelector('[data-field="name"]').textContent + ' | ' + l.querySelector('[data-field="price"]')?.textContent),
  );
  return { count, lines, subtotal: await page.getByTestId('cart-subtotal').textContent() };
});

// 09: cart measures and captures
await step('09-cart', async () => {
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  const metrics = await pageMetrics(page);
  const tab = await tabWalk(null);
  const mot = await motion([
    ['stepper +', page.locator('[data-action="increment"]')],
    ['Checkout', page.getByRole('link', { name: 'Checkout', exact: true })],
  ]);
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  const sh = await shadows([
    ['lines card', page.locator('ul.divide-y')],
    ['totals card', page.getByTestId('cart-subtotal').locator('xpath=../..')],
  ]);
  for (const width of WIDTHS)
    for (const scheme of SCHEMES)
      for (const lang of LANGS) {
        await setState(page, { width, scheme, lang });
        await capture(page, `cart-${width}-${scheme}-${lang}`);
      }
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  return { metrics, tabStops: tab.stops, noRing: tab.noRing, motion: mot, shadows: sh };
});

await step('10-text-cart-signed-out', () => textCells('/cart'));

// 11: menu, no session
await page.goto('/');
await step('11-menu-no-session', async () => {
  await page.getByRole('button', { name: 'Try the demo' }).waitFor();
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  const metrics = await pageMetrics(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  const metricsDark = await pageMetrics(page);
  await page.emulateMedia({ colorScheme: 'light' });
  const tab = await tabWalk(null);
  const mot = await motion([
    ['bowl card', page.locator('[data-testid="product-card"]')],
    ['Try the demo', page.getByRole('button', { name: 'Try the demo' })],
    ['card add', page.locator('[data-action="add-to-cart"]')],
  ]);
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  const metrics1440 = await pageMetrics(page);
  const sh = await shadows([
    ['bowl card', page.locator('[data-slug="classic-salmon"]')],
    ['side card', page.locator('[data-slug="miso-soup"]')],
    ['banner disc', page.locator('section.bg-brand-soft [aria-hidden] > span')],
    ['hero photo', page.locator('main img').first().locator('xpath=..')],
  ]);
  const hero = await page.locator('main img').first().evaluate((i) => ({ alt: i.alt, loading: i.loading, fetchPriority: i.fetchPriority, src: i.currentSrc.replace(location.origin, '') }));
  for (const width of WIDTHS)
    for (const scheme of SCHEMES)
      for (const lang of LANGS) {
        await setState(page, { width, scheme, lang });
        await capture(page, `menu-${width}-${scheme}-${lang}`);
      }
  await setState(page, { width: 390, scheme: 'dark', lang: 'en' });
  await capture(page, 'menu-390-dark-en-first-screen', false);
  await setState(page, { width: 390, scheme: 'light', lang: 'vi' });
  await capture(page, 'menu-390-light-vi-first-screen', false);
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  return { metrics, metricsDarkSolid: metricsDark.solid, metrics1440Solid: metrics1440.solid, tabStops: tab.stops, noRing: tab.noRing, motion: mot, shadows: sh, hero };
});

await step('12-text-menu-signed-out', () => textCells('/'));

// 13: header signed out
await step('13-header-signed-out', () => headerSweep('signed-out', HEADER_WIDTHS));

// 14: start the demo on the menu (one sandbox for the rest)
await step('14-demo-started', async () => {
  await setState(page, { width: 1280, scheme: 'light', lang: 'en' });
  const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const res = await answer;
  await page.getByTestId('current-user').waitFor();
  await page.getByRole('button', { name: 'Open admin view' }).waitFor();
  const out = { status: res.status() };
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 1024 ? 844 : 900 });
      await page.waitForTimeout(100);
      out[`${scheme}-${width}`] = (await pageMetrics(page)).solid;
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  await capture(page, 'menu-390-light-en-demo', false);
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  await capture(page, 'menu-1440-light-en-demo', false);
  out.openAdmin = await styleOf(page.getByRole('button', { name: 'Open admin view' }), ['backgroundColor', 'color', 'borderTopColor']);
  out.cart = await page.getByTestId('cart-count').textContent();
  return out;
});

// 15: header signed in, Demo guest
await step('15-header-signed-in-short', async () => {
  const sweep = await headerSweep('short', HEADER_WIDTHS);
  const aria = await page.getByRole('banner').ariaSnapshot();
  return { sweep, aria };
});

// 16: header signed in, long name (the browser rewrites the name in API answers)
await page.route('**/api/v1/**', async (route) => {
  const response = await route.fetch();
  const type = response.headers()['content-type'] ?? '';
  if (!type.includes('json')) return route.fulfill({ response });
  const body = (await response.text()).replaceAll('"name":"Demo guest"', `"name":"${LONG}"`);
  return route.fulfill({ response, body });
});
await step('16-header-signed-in-long', async () => {
  await page.reload();
  await page.getByTestId('current-user').waitFor();
  const sweep = await headerSweep('long', HEADER_WIDTHS);
  const aria = await page.getByRole('banner').ariaSnapshot();
  return { sweep, aria };
});

// 17: large text signed in (long name): /, /cart, /build with the bowl
await step('17-text-menu-signed-in', () => textCells('/ signed in'));
await page.goto('/cart');
await page.getByTestId('cart-line').first().waitFor();
await step('18-text-cart-signed-in', () => textCells('/cart signed in'));
await page.goto('/build');
await step('19-text-build-signed-in', async () => {
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  await buildReferenceBowl();
  return textCells('/build signed in');
});

save('20-console-errors', consoleErrors);
await browser.close();
