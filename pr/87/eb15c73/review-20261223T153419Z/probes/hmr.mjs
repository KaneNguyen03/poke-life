// usage: node hmr.mjs <label>  (vite dev must be running on POKE_WEB_PORT)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const CLONE = '<scratch>/clone';
const require = createRequire(CLONE + '/package.json');
const { chromium } = require('playwright');
const port = process.env.WEB_PORT;
const label = process.argv[2];
const files = {
  panel: CLONE + '/apps/web/src/features/ai-suggest/SuggestPanel.tsx',
  page: CLONE + '/apps/web/src/features/bowl-builder/BowlBuilderPage.tsx',
};
const browser = await chromium.launch();
const out = [];
try {
  for (const [name, file] of Object.entries(files)) {
    const page = await browser.newPage();
    const logs = [];
    let loads = 0;
    page.on('console', (m) => logs.push(m.text()));
    page.on('load', () => (loads += 1));
    await page.goto(`http://localhost:${port}/build`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.evaluate(() => (window.__marker = 'kept'));
    const before = loads;
    const src = readFileSync(file, 'utf8');
    const edited = src.replace("const { t } = useI18n();", "const { t } = useI18n(); ").replace("const { locale } = useI18n();", "const { locale } = useI18n(); ");
    if (edited === src) throw new Error('no edit for ' + name);
    writeFileSync(file, edited);
    await page.waitForTimeout(6000);
    writeFileSync(file, src);
    const marker = await page.evaluate(() => window.__marker ?? null).catch(() => 'evaluate failed');
    await page.waitForTimeout(3000);
    out.push({ label, edited: name, fullReloads: loads - before, windowStateKept: marker === 'kept', viteLines: logs.filter((l) => l.includes('[vite]') || l.includes('[hmr]')) });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(out, null, 1));
