import { createRequire } from 'node:module';

const [repo, base, log] = process.argv.slice(2);
const { chromium } = createRequire(`${repo}/package.json`)('playwright');
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => localStorage.setItem('poke-locale', 'en'));
const shop = await context.newPage();
await shop.goto(`${base}/`);
await shop.getByRole('button', { name: 'Try the demo' }).click();
const [admin] = await Promise.all([
  context.waitForEvent('page'),
  shop.getByRole('button', { name: 'Open admin view' }).click(),
]);
await admin.waitForURL(/\/admin$/);
await admin.goto(`${base}/admin/orders`);
const cards = admin.locator('section[data-status="DELIVERED"] li[data-order-id]');
await cards.first().waitFor();
const rows = await cards.evaluateAll((all) =>
  all.map((card) => `${card.querySelector('h4')?.textContent?.trim()} ${card.querySelector('time')?.getAttribute('datetime')}`),
);
console.log(`a fresh demo C's Delivered column: ${rows.length} cards; first five: ${rows.slice(0, 5).join(' | ')}; last: ${rows.at(-1)}`);
const numbers = rows.map((row) => Number(row.split(' ')[0].slice(1)));
const times = rows.map((row) => Date.parse(row.split(' ')[1]));
console.log(`numbers fall as dates fall down the column: ${numbers.every((n, i) => i === 0 || n < numbers[i - 1]) && times.every((t, i) => i === 0 || t <= times[i - 1])}`);
await admin.screenshot({ path: `${log}/c-board.png`, fullPage: false });
await browser.close();
