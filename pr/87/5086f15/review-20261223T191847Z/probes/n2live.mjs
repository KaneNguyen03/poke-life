// N2 live: proteins archived before the builder loads, restored after; then ask. Run once per build (head, main).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, record, counter, isSuggest } from './lib.mjs';
const CLONE = '<scratch>/clone';
const L = '<scratch>/live';
const label = process.argv[2];
const sql = (q) =>
  execFileSync(CLONE + '/scripts/docker.sh', ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-At', '-c', q], { cwd: CLONE, encoding: 'utf8' }).trim();
const out = { label };
const browser = await chromium.launch();
async function ask(page, panel, steps) {
  await panel.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  await panel.getByLabel('Calorie target').focus();
  for (let i = 0; i < steps; i += 1) await page.keyboard.press('ArrowRight');
  const said = await record(panel);
  const answered = page.waitForResponse((r) => isSuggest(r.url()));
  await panel.getByRole('button', { name: 'Show suggestions' }).click();
  const answer = await (await answered).json();
  await page.waitForFunction(() => !/Finding/.test(document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? 'Finding'));
  await page.waitForTimeout(3000);
  return { answer, said: await said() };
}
try {
  // ordinary ask, no catalog change
  {
    const { context, page } = await newShop(browser);
    const seen = counter(page);
    const panel = await toBuilder(page);
    await page.waitForTimeout(1500);
    const beforeAsk = seen.ingredients;
    const { said } = await ask(page, panel, 1);
    out.ordinary = { ingredientReadsOnLoad: beforeAsk, ingredientReadsAfterAsk: seen.ingredients - beforeAsk, suggestRequests: seen.suggest, said, log: seen.log };
    await context.close();
  }
  // catalog changed after the page loaded
  const { context, page } = await newShop(browser);
  const ids = sql("update ingredients set archived_at = now() where category = 'PROTEIN' and archived_at is null returning id").split('\n').filter((l) => /^[0-9a-f-]{36}$/.test(l));
  out.archived = ids.length;
  const seen = counter(page);
  const panel = await toBuilder(page);
  out.rowsAtLoad = await page.locator('[data-category] li[data-slug]').count();
  out.restored = sql(`update ingredients set archived_at = null where id in (${ids.map((i) => `'${i}'`).join(',')}) returning id`).split('\n').filter((l) => /^[0-9a-f-]{36}$/.test(l)).length;
  const catalog = await (await page.request.get('/api/v1/ingredients')).json();
  const slug = new Map(catalog.map((i) => [i.id, i.slug]));
  const proteinIds = new Set(ids);
  const beforeAsk = seen.ingredients;
  const { answer, said } = await ask(page, panel, 2);
  out.answer = answer.suggestions.map((s) => ({ name: s.name, kcal: s.kcal, items: s.items.map((i) => `${slug.get(i.ingredientId)}${i.portions > 1 ? ' x' + i.portions : ''}${proteinIds.has(i.ingredientId) ? ' (restored)' : ''}`) }));
  out.ingredientReadsAfterAsk = seen.ingredients - beforeAsk;
  out.suggestRequests = seen.suggest;
  out.status = await panel.getByRole('status').innerText();
  out.said = said;
  out.cards = await panel.getByTestId('suggestion').evaluateAll((cards) =>
    cards.map((c) => ({ name: c.querySelector('h3')?.textContent, kcal: c.querySelector('[data-field="kcal"]')?.textContent, rows: [...c.querySelectorAll('li[data-slug]')].map((li) => li.textContent) })),
  );
  await page.screenshot({ path: `${L}/20-n2-${label}-cards.png`, fullPage: true });
  const first = panel.getByTestId('suggestion').first();
  if (await first.count()) {
    await first.getByRole('button', { name: /^Use this bowl/ }).click();
    await page.waitForTimeout(800);
    const summary = page.getByTestId('bowl-summary');
    out.builderKcal = await summary.locator('[data-field="kcal"]').innerText().catch(() => null);
    out.builderRows = await page.locator('li[data-slug]:has([data-field="portions"])').evaluateAll((rows) => rows.map((r) => `${r.dataset.slug} ${r.querySelector('[data-field="portions"]')?.textContent}`));
    out.unknownLines = await page.getByTestId('unknown-ingredient').count();
    const add = page.getByRole('button', { name: 'Add to cart', exact: true });
    out.addToCart = { disabled: await add.isDisabled(), ariaDisabled: await add.getAttribute('aria-disabled') };
    out.builderMessages = await page.locator('[data-testid="bowl-summary"] [role="status"], [data-testid="bowl-summary"] [role="alert"], [data-testid="unknown-ingredient"]').allInnerTexts();
    await page.screenshot({ path: `${L}/21-n2-${label}-builder.png`, fullPage: true });
  }
  out.ingredientReadsTotal = seen.ingredients;
  out.log = seen.log;
  await context.close();
} finally {
  await browser.close();
}
writeFileSync(`${L}/20-n2-${label}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
