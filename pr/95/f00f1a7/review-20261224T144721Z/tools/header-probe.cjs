const fs = require('fs');
const path = require('path');
const [clone, base, label, out] = process.argv.slice(2);
const { chromium } = require(path.join(clone, 'node_modules/playwright'));

const ip = (n) => `2001:db8:95:${n.toString(16)}::1`;

async function describeHeader(page) {
  return page.evaluate(() => {
    const header = document.querySelector('header');
    const r = (e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 100) / 100); };
    const link = [...header.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Poke Life');
    const mark = link?.previousElementSibling;
    const controls = [...header.querySelectorAll('a, button, [tabindex], svg, [data-testid]')].map((e) => ({
      tag: e.tagName.toLowerCase(),
      text: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      box: r(e),
    }));
    return {
      header: r(header),
      mark: mark ? {
        tag: mark.tagName.toLowerCase(),
        ariaHidden: mark.getAttribute('aria-hidden'),
        focusable: mark.getAttribute('focusable'),
        tabindex: mark.getAttribute('tabindex'),
        tabIndexProp: mark.tabIndex,
        role: mark.getAttribute('role'),
        title: mark.querySelector('title')?.textContent ?? null,
        box: r(mark),
      } : null,
      linkBox: link ? r(link) : null,
      controls,
    };
  });
}

async function tabOrder(page) {
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await page.locator('body').click({ position: { x: 1, y: 799 }, force: true }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());
  const order = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const inHeader = !!e.closest('header');
      return { inHeader, tag: e.tagName.toLowerCase(), name: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), href: e.getAttribute('href') };
    });
    if (!f) continue;
    if (!f.inHeader) { if (order.length) break; else continue; }
    order.push(`${f.tag}${f.href ? `[${f.href}]` : ''} "${f.name}"`);
  }
  return order;
}

(async () => {
  const browser = await chromium.launch();
  const result = {};
  let n = label === 'main' ? 1 : 100;
  for (const signed of ['out', 'in']) {
    for (const colorScheme of ['light', 'dark']) {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, colorScheme, extraHTTPHeaders: { 'cf-connecting-ip': ip(n++) } });
        const page = await context.newPage();
        await page.goto(base + '/');
        await page.getByRole('banner').waitFor();
        if (signed === 'in') {
          const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
          await page.getByRole('button', { name: 'Try the demo' }).click();
          const res = await answer;
          if (res.status() !== 201) throw new Error(`demo ${res.status()}`);
          await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
        }
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        const key = `${signed} ${colorScheme} ${width}`;
        const snapshot = await page.getByRole('banner').ariaSnapshot();
        const name = await page.getByRole('banner').getByRole('link', { name: 'Poke Life', exact: true }).count();
        const accName = await page.getByRole('banner').locator('a[href]').first().evaluate((a) => a.textContent.trim());
        const d = await describeHeader(page);
        const order = await tabOrder(page);
        await page.evaluate(() => document.activeElement?.blur());
        await page.mouse.move(0, 799);
        await page.waitForTimeout(150);
        fs.writeFileSync(path.join(out, `header-${label}-signed-${signed}-${width}-${colorScheme}.png`), await page.getByRole('banner').screenshot());
        result[key] = { exactPokeLifeLinks: name, firstLinkText: accName, ...d, tabOrder: order, ariaSnapshot: snapshot };
        await context.close();
      }
    }
  }
  fs.writeFileSync(path.join(out, `header-probe-${label}.json`), JSON.stringify(result, null, 1));
  console.log(`wrote header-probe-${label}.json`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
