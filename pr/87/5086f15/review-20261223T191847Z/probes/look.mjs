// usage: node look.mjs <label>   screenshots of the panel (cards open, closed fresh, closed after an answer)
// at 1440 and 390 px, 100 % text, light and dark, en and vi; the same fallback answer served to every build.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, isSuggest } from './lib.mjs';
const label = process.argv[2];
const C = '<scratch>/captures';
const dir = `${C}/look-${label}`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const geometry = {};
async function language(page, lang) {
  await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: lang }).click();
}
try {
  for (const lang of ['en', 'vi']) {
    const fixture = `${C}/answer-${lang}.json`;
    for (const scheme of ['light', 'dark']) {
      for (const width of [1440, 390]) {
        const { context, page } = await newShop(browser, { viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: 1 });
        if (existsSync(fixture)) {
          const body = readFileSync(fixture, 'utf8');
          await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (r) => r.fulfill({ status: 200, contentType: 'application/json', body }));
        }
        const panel = await toBuilder(page);
        await language(page, lang);
        await page.evaluate(() => document.fonts.ready);
        const name = `${lang}-${scheme}-${width}`;
        await page.mouse.move(0, 0);
        await panel.screenshot({ path: `${dir}/${name}-closed-fresh.png`, animations: 'disabled' });
        const fresh = await panel.evaluate((s) => ({ h: s.getBoundingClientRect().height, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        await panel.locator('[data-action="toggle-suggest"]').click();
        await panel.locator('input[type="range"]').focus();
        for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
        const answered = page.waitForResponse((r) => isSuggest(r.url()));
        await panel.locator('[data-action="ask"]').click();
        const res = await answered;
        if (!existsSync(fixture)) writeFileSync(fixture, await res.text());
        await panel.getByTestId('suggestion').first().waitFor();
        await page.evaluate(() => document.activeElement?.blur());
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        await panel.screenshot({ path: `${dir}/${name}-open-cards.png`, animations: 'disabled' });
        await panel.locator('[data-action="toggle-suggest"]').click();
        await page.evaluate(() => document.activeElement?.blur());
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        await panel.screenshot({ path: `${dir}/${name}-closed-answered.png`, animations: 'disabled' });
        geometry[name] = {
          freshClosed: fresh,
          answeredClosed: await panel.evaluate((s) => {
            const st = s.querySelector('[role="status"]');
            const r = st?.getBoundingClientRect();
            return { h: s.getBoundingClientRect().height, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, status: st ? { w: r.width, h: r.height, position: getComputedStyle(st).position, text: st.textContent } : null };
          }),
        };
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
writeFileSync(`${dir}/geometry.json`, JSON.stringify(geometry, null, 1));
console.log(JSON.stringify(geometry));
