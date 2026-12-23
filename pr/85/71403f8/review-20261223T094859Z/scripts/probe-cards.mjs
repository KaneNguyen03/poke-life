import { appendFileSync, writeFileSync } from 'node:fs';
import {
  chromium, SUGGEST, ingredientsById, newContext, trackSuggest, startDemo, toBuilder, openPanel,
  setTarget, readCards, readBuilder, digits,
} from './lib.mjs';

const OUT = '<scratch>/out/probe-cards.jsonl';
writeFileSync(OUT, '');
const out = (row) => { appendFileSync(OUT, `${JSON.stringify(row)}\n`); console.log(JSON.stringify(row)); };
const byId = await ingredientsById();
const slugsOf = (items) => items.map((i) => `${byId.get(i.ingredientId)?.slug ?? `UNKNOWN:${i.ingredientId}`}x${i.portions}`).sort().join(',');
const browser = await chromium.launch();
const vnd = (n) => `${n.toLocaleString('en-US')}\u00a0₫`;

const DIETS = [[], ['vegetarian'], ['vegan'], ['no-seafood']];
let ip = 50;
for (const diet of DIETS) {
  const context = await newContext(browser, `198.51.100.${ip++}`);
  const page = await context.newPage();
  trackSuggest(page);
  await startDemo(page);
  await toBuilder(page);
  const panel = await openPanel(page);
  await setTarget(page, 700);
  for (const d of diet) await page.locator(`[data-diet="${d}"]`).click();
  const answer = page.waitForResponse((r) => new URL(r.url()).pathname === SUGGEST);
  await page.locator('[data-action="ask"]').click();
  const response = await (await answer).json();
  await page.waitForTimeout(500);
  const cards = await readCards(panel);
  const rows = [];
  for (let i = 0; i < response.suggestions.length; i += 1) {
    const s = response.suggestions[i];
    await panel.getByTestId('suggestion').nth(i).locator('[data-action="use"]').click();
    await page.waitForTimeout(300);
    const b = await readBuilder(page);
    const builderItems = b.items.map((x) => `${x.slug}x${x.portions}`).sort().join(',');
    const tags = s.items.flatMap((x) => byId.get(x.ingredientId)?.tags ?? []);
    rows.push({
      card: i + 1, name: cards[i].name,
      cardKcal: cards[i].kcal, responseKcal: s.kcal, builderKcal: b.kcal,
      cardPrice: cards[i].price, responsePrice: s.priceVnd, builderPrice: b.price,
      responseItems: slugsOf(s.items), builderItems,
      kcalMatch: digits(cards[i].kcal) === s.kcal && cards[i].kcal === b.kcal,
      priceMatch: cards[i].price === vnd(s.priceVnd) && cards[i].price === b.price,
      itemsMatch: slugsOf(s.items) === builderItems,
      dietOk: diet.includes('vegan') ? s.items.every((x) => byId.get(x.ingredientId)?.tags.includes('vegan'))
        : diet.includes('vegetarian') ? s.items.every((x) => { const t = byId.get(x.ingredientId)?.tags ?? []; return t.includes('vegetarian') || t.includes('vegan'); })
        : diet.includes('no-seafood') ? !tags.includes('seafood') : true,
      focusAfter: await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
    });
  }
  out({ diet: diet.join('+') || 'none', source: response.source, status: await panel.getByRole('status').textContent(), cards: rows.length, rows });
  await context.close();
}

{
  const context = await newContext(browser, `198.51.100.${ip++}`);
  const page = await context.newPage();
  await startDemo(page);
  await toBuilder(page);
  const panel = await openPanel(page);
  const id = (slug) => [...byId.values()].find((x) => x.slug === slug).id;
  const mocks = [
    { label: 'numbers disagree with items (items = rice x2, salmon, ponzu x2: 700 kcal, 105,000)', suggestion: { name: 'Mismatch bowl', reason: 'Mocked.', items: [{ ingredientId: id('rice'), portions: 2 }, { ingredientId: id('salmon'), portions: 1 }, { ingredientId: id('ponzu'), portions: 2 }], kcal: 999, priceVnd: 1000 } },
    { label: 'an item the catalog does not have', suggestion: { name: 'Ghost bowl', reason: 'Mocked.', items: [{ ingredientId: id('rice'), portions: 1 }, { ingredientId: '00000000-0000-4000-8000-000000000000', portions: 1 }, { ingredientId: id('ponzu'), portions: 1 }], kcal: 260, priceVnd: 45000 } },
    { label: 'portions above the ingredient maximum', suggestion: { name: 'Big bowl', reason: 'Mocked.', items: [{ ingredientId: id('rice'), portions: 5 }, { ingredientId: id('salmon'), portions: 5 }, { ingredientId: id('ponzu'), portions: 1 }], kcal: 2120, priceVnd: 330000 } },
  ];
  let current;
  await page.route((u) => u.pathname === SUGGEST, (route) => route.fulfill({ json: { source: 'model', suggestions: [current] } }));
  await page.locator('li[data-slug="edamame"] [data-action="add"]').click();
  for (const m of mocks) {
    current = m.suggestion;
    await page.locator('[data-action="ask"]').click();
    await panel.getByTestId('suggestion').first().waitFor();
    await page.waitForTimeout(300);
    const card = (await readCards(panel))[0];
    await panel.getByTestId('suggestion').first().locator('[data-action="use"]').click();
    await page.waitForTimeout(300);
    const b = await readBuilder(page);
    const violations = await page.getByTestId('bowl-summary').locator('[data-field="violations"] li').allTextContents();
    const addDisabled = await page.locator('[data-action="add-to-cart"]').isDisabled();
    out({ mock: m.label, card, builder: b, violations, addToCartDisabled: addDisabled });
  }
  await context.close();
}

{
  const context = await newContext(browser, `198.51.100.${ip++}`);
  const page = await context.newPage();
  await startDemo(page);
  await toBuilder(page);
  const panel = await openPanel(page);
  await setTarget(page, 700);
  await page.locator('[data-action="ask"]').click();
  await panel.getByTestId('suggestion').first().waitFor();
  await page.locator('[data-diet="vegan"]').click();
  await setTarget(page, 450);
  await page.waitForTimeout(300);
  const cards = await readCards(panel);
  await panel.getByTestId('suggestion').first().locator('[data-action="use"]').click();
  await page.waitForTimeout(300);
  const b = await readBuilder(page);
  await page.screenshot({ path: '<home-path>', clip: { x: 0, y: 300, width: 1440, height: 700 } });
  out({ case: 'asked 700 with no diet, then pressed Vegan and moved slider to 450, cards kept', status: await panel.getByRole('status').textContent(), slider: await panel.locator('input[type="range"]').inputValue(), veganPressed: await page.locator('[data-diet="vegan"]').getAttribute('aria-pressed'), cardsShown: cards.length, firstCard: cards[0], builderAfterUse: b });
  await context.close();
}
await browser.close();
