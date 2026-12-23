import { writeFileSync } from 'node:fs';
import {
  chromium, WEB, SUGGEST, ingredientsById, newContext, trackSuggest, startDemo, toBuilder,
  openPanel, setTarget, readCards, readBuilder, digits,
} from './lib.mjs';

const OUT = '<scratch>/live';
const CAP = '<home-path>';
const rows = [];
const log = (name, value) => {
  writeFileSync(`${OUT}/${name}.json`, `${JSON.stringify(value, null, 2)}\n`);
  console.log(name, JSON.stringify(value));
};

const byId = await ingredientsById();
const browser = await chromium.launch();
const context = await newContext(browser, '198.51.100.20');
const page = await context.newPage();
const sent = trackSuggest(page);

await startDemo(page);
await toBuilder(page);
const panel = await openPanel(page);
await setTarget(page, 700);
const answer = page.waitForResponse((r) => new URL(r.url()).pathname === SUGGEST);
await panel.locator('[data-action="ask"]').click();
const response = await (await answer).json();
await panel.getByTestId('suggestion').first().waitFor();
const cards = await readCards(panel);
const status = await panel.getByRole('status').textContent();
log('02-ask-700', {
  status,
  response: {
    source: response.source,
    suggestions: response.suggestions.map((s) => ({
      name: s.name, kcal: s.kcal, priceVnd: s.priceVnd,
      items: s.items.map((i) => ({ slug: byId.get(i.ingredientId)?.slug, portions: i.portions })),
    })),
  },
  cards,
});
await page.screenshot({ path: `${CAP}/live-01-cards-700.png`, fullPage: true });

await panel.getByTestId('suggestion').first().locator('[data-action="use"]').click();
await page.getByTestId('bowl-summary').locator('[data-field="kcal"]').waitFor();
const builder = await readBuilder(page);
const first = response.suggestions[0];
const expectedItems = first.items
  .map((i) => ({ slug: byId.get(i.ingredientId)?.slug, portions: i.portions }))
  .sort((a, b) => a.slug.localeCompare(b.slug));
log('03-use-first', { card: cards[0], builder, expectedItems, focused: await page.evaluate(() => document.activeElement?.getAttribute('data-action')) });
await page.screenshot({ path: `${CAP}/live-02-after-use.png`, fullPage: true });
const cardKcal = digits(cards[0].kcal);
rows.push(['First card for 700 kcal within 660-740', '660-740', cards[0].kcal, cardKcal >= 660 && cardKcal <= 740]);
rows.push(['Builder total after "Use this bowl" = card kcal', cards[0].kcal, builder.kcal, builder.kcal === cards[0].kcal]);
rows.push(['Builder price = card price', cards[0].price, builder.price, builder.price === cards[0].price]);
rows.push([
  'Builder items = response items of card 1',
  JSON.stringify(expectedItems),
  JSON.stringify([...builder.items].sort((a, b) => a.slug.localeCompare(b.slug))),
  JSON.stringify(expectedItems) === JSON.stringify([...builder.items].sort((a, b) => a.slug.localeCompare(b.slug))),
]);

let adminToken;
context.on('response', async (r) => {
  if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/auth/refresh' && r.request().headers()['x-poke-slot'] === 'admin' && r.ok())
    adminToken ??= (await r.json()).accessToken;
});
await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
await page.waitForURL('**/cart');
await page.getByRole('link', { name: 'Checkout', exact: true }).click();
await page.getByLabel('Cash on delivery').check();
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.waitForURL(/\/(?:pay|order-placed)\/([0-9a-f-]{36})$/);
const orderId = /([0-9a-f-]{36})$/.exec(page.url())[1];
const opened = context.waitForEvent('page');
await page.getByRole('button', { name: 'Open admin view' }).click();
const admin = await opened;
await admin.waitForURL('**/admin');
for (let i = 0; i < 50 && !adminToken; i += 1) await admin.waitForTimeout(100);
const placed = await admin.evaluate(async ({ token }) => {
  const r = await fetch('/api/v1/admin/orders?status=PLACED', { headers: { authorization: `Bearer ${token}` } });
  return r.json();
}, { token: adminToken });
const order = placed.find((o) => o.id === orderId);
log('04-admin-order', { orderFound: Boolean(order), totalKcal: order?.totalKcal, lines: order?.lines?.map((l) => ({ kind: l.kind, quantity: l.quantity })) });
await admin.screenshot({ path: `${CAP}/live-03-admin-tab.png` });
rows.push(['totalKcal in the admin tab', String(cardKcal), String(order?.totalKcal), order?.totalKcal === cardKcal]);
await admin.close();

const firstAt = sent[0].t;
const wait = Math.max(0, firstAt + 61_000 - Date.now());
await page.waitForTimeout(wait);
await toBuilder(page);
const panel2 = await openPanel(page);
const said = [];
await page.exposeFunction('reportSaid', (t) => said.push(t));
await panel2.getByRole('status').evaluate((region) => {
  new MutationObserver(() => window.reportSaid(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
});
const before = sent.length;
const burstStart = Date.now();
for (let n = 1; n <= 4; n += 1) {
  await panel2.locator('[data-action="ask"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.getAttribute('data-answer') !== 'loading');
}
await page.waitForTimeout(3_000);
const burst = sent.slice(before).map((e) => e.status);
const finalStatus = await panel2.getByRole('status').textContent();
log('05-rate-limit', { secondsForFour: (Date.now() - burstStart - 3000) / 1000, statuses: burst, finalStatus, said, slider: await panel2.locator('input[type="range"]').inputValue() });
await page.screenshot({ path: `${CAP}/live-04-rate-limit.png`, fullPage: true });
rows.push(['4th request in a minute shows the rate-limit message', '200,200,200,429 + message', `${burst.join(',')} / ${finalStatus}`, burst.join(',') === '200,200,200,429' && /too often/.test(finalStatus)]);

log('06-all-suggest-requests', sent.map(({ method, status }) => ({ method, status })));
writeFileSync(`${OUT}/07-compare.md`, ['| Condition | Expected | Seen | Pass |', '|---|---|---|---|', ...rows.map((r) => `| ${r.map(String).join(' | ')} |`)].join('\n') + '\n');
console.log(rows);
await browser.close();
