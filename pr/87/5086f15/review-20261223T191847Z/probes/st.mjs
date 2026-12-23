import { chromium, newShop, toBuilder } from './lib.mjs';
const browser = await chromium.launch();
const { page } = await newShop(browser);
await toBuilder(page);
console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="status"], output, [aria-live]')].map((e) => ({ tag: e.tagName, role: e.getAttribute('role'), live: e.getAttribute('aria-live'), inPanel: Boolean(e.closest('[data-testid="ai-suggest"]')), testid: e.closest('[data-testid]')?.getAttribute('data-testid'), cls: e.className.slice(0, 40) })))));
await browser.close();
