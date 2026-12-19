import { adminCatalog, adminSignIn, API, apiToken, browser, CAPTURES, log, newPage, openCatalog, save } from './lib.mjs';

const WIDTHS = [320, 340, 360, 375, 390];
const SIZES = [100, 150, 175, 200];
const token = await apiToken();
for (const slug of ['tempura-flakes', 'seaweed-salad']) {
  const item = (await adminCatalog(token)).ingredients.find((i) => i.slug === slug);
  if (item.archivedAt === null) await fetch(`${API}/admin/ingredients/${item.id}/archive`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
}
const { page } = await newPage(390, 844);
await adminSignIn(page);
await openCatalog(page);

const measure = (selector) =>
  page.evaluate((selector) => {
    const doc = document.documentElement;
    const sideways = doc.scrollWidth - window.innerWidth;
    const boxes = selector
      ? [...document.querySelectorAll(selector)]
      : [...document.querySelectorAll('tr[data-ingredient], li[data-product]')];
    const past = [];
    for (const box of boxes) {
      const outer = box.getBoundingClientRect();
      if (outer.width === 0) continue;
      if (outer.right > window.innerWidth + 0.5 || outer.left < -0.5)
        past.push(`${box.tagName}${box.dataset.ingredient ?? box.dataset.product ?? ''} itself ${Math.round(outer.left)}..${Math.round(outer.right)}`);
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects())
          if (rect.width > 0 && (rect.right > outer.right + 0.5 || rect.left < outer.left - 0.5)) {
            past.push(`"${node.textContent.trim().slice(0, 24)}" in ${box.tagName.toLowerCase()}${box.dataset.ingredient ? `@${box.dataset.ingredient}` : box.dataset.product ? `@${box.dataset.product}` : ''} by ${Math.round(Math.max(rect.right - outer.right, outer.left - rect.left))}px`);
            break;
          }
      }
      for (const element of box.querySelectorAll('*')) {
        const rect = element.getBoundingClientRect();
        if (rect.width > 0 && (rect.right > outer.right + 0.5 || rect.left < outer.left - 0.5)) {
          past.push(`<${element.tagName.toLowerCase()}${element.getAttribute('name') ? ` name=${element.getAttribute('name')}` : ''}> by ${Math.round(Math.max(rect.right - outer.right, outer.left - rect.left))}px`);
          break;
        }
      }
      if (box.scrollWidth > box.clientWidth + 1 && box.tagName === 'DIALOG') past.push(`dialog scrolls ${box.scrollWidth - box.clientWidth}px`);
    }
    return { sideways, past: [...new Set(past)].slice(0, 4) };
  }, selector);

async function sweep(view, selector, locale) {
  const failing = [];
  const grid = [];
  for (const width of WIDTHS) {
    const row = [];
    for (const size of SIZES) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${size}%`;
      }, size);
      await page.waitForTimeout(60);
      const { sideways, past } = await measure(selector);
      row.push(sideways === 0 && past.length === 0 ? '0' : `${sideways}${past.length ? '*' : ''}`);
      if (sideways !== 0 || past.length) failing.push(`${width}px ${size}%: sideways ${sideways}px; ${past.join('; ')}`);
    }
    grid.push(`| ${width} | ${row.join(' | ')} |`);
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  log(`### ${view}, ${locale}: px the page scrolls sideways (* = something paints past its card or dialog)`);
  log('| width | 100 % | 150 % | 175 % | 200 % |');
  log('| --- | --- | --- | --- | --- |');
  for (const line of grid) log(line);
  for (const line of failing) log(`  fail: ${line}`);
}

async function openDialog(kind) {
  if (kind === 'ingredient dialog') await page.getByRole('button', { name: /New ingredient|Thêm nguyên liệu|nguyên liệu/i }).first().click();
  if (kind === 'menu-item dialog') await page.locator('section button[aria-haspopup="dialog"]').nth(1).click().catch(() => undefined);
  if (kind === 'recipe editor') await page.locator('li[data-product="teriyaki-chicken"] button').nth(1).click();
  if (kind === 'archive dialog') await page.locator('tr[data-ingredient="avocado"] button').nth(2).click();
  await page.locator('dialog[open]').waitFor();
}

const views = ['ingredient dialog', 'menu-item dialog', 'recipe editor', 'archive dialog', 'refused recipe'];
for (const locale of ['en', 'vi']) {
  if (locale === 'vi') {
    await page.locator('button[lang="vi"]').first().click();
    await page.waitForTimeout(200);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: `${CAPTURES}/l-catalog-1440-${locale}.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${CAPTURES}/l-catalog-390-${locale}.png`, fullPage: true });
  await sweep('catalog page (every row card)', null, locale);
  for (const view of views) {
    await page.setViewportSize({ width: 390, height: 844 });
    const buttons = page.locator('section > div > button[aria-haspopup="dialog"]');
    if (view === 'ingredient dialog') await buttons.nth(0).click();
    else if (view === 'menu-item dialog') await buttons.nth(1).click();
    else if (view === 'refused recipe') {
      await page.locator('li[data-product="spicy-tuna"] button').nth(1).click();
      await page.locator('dialog[open]').waitFor();
      await page.locator('dialog[open] button[type="submit"]').click();
      await page.locator('dialog[open] [aria-invalid="true"]').first().waitFor();
    } else await openDialog(view);
    await page.locator('dialog[open]').waitFor();
    if (view !== 'menu-item dialog') {
      await page.screenshot({ path: `${CAPTURES}/l-${view.replace(/ /g, '-')}-390-${locale}.png` });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.screenshot({ path: `${CAPTURES}/l-${view.replace(/ /g, '-')}-1440-${locale}.png` });
    }
    await sweep(view, 'dialog[open]', locale);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  }
}
save('<scratch>/out/layout-01-large-text-sweep.txt');
await browser.close();
