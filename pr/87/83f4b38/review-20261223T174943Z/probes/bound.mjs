// The re-read's 3 s bound on the head build: endings, the guard, late answers, and the builder's own first load.
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, record } from './lib.mjs';
const L = '<scratch>/live';
const X = '00000000-0000-4000-8000-000000000999';
const ONLY = process.argv.slice(2);
const out = {};
const browser = await chromium.launch();
const bowl = (name, ids) => ({ name, reason: 'Fresh.', items: ids.map((ingredientId) => ({ ingredientId, portions: 1 })), kcal: 640, priceVnd: 120_000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statusText = (page) => page.evaluate(() => document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? null);

async function scenario(name, run) {
  if (ONLY.length && !ONLY.some((o) => name.startsWith(o))) return;
  const { context, page } = await newShop(browser);
  const t0 = Date.now();
  const log = [];
  const at = () => Date.now() - t0;
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    if (p === '/api/v1/ingredients' || p === '/api/v1/ai/bowl-suggestions') log.push(`${at()} ms ${r.method()} ${p.split('/').pop()}`);
  });
  page.on('requestfailed', (r) => { if (new URL(r.url()).pathname === '/api/v1/ingredients') log.push(`${at()} ms ingredients request failed: ${r.failure()?.errorText}`); });
  page.on('requestfinished', (r) => { if (new URL(r.url()).pathname === '/api/v1/ingredients') log.push(`${at()} ms ingredients request finished`); });
  const catalog = await (await page.request.get('/api/v1/ingredients')).json();
  const r = { log };
  try {
    await run({ page, context, catalog, r, at, log });
  } catch (e) {
    r.error = String(e).slice(0, 300);
  }
  out[name] = r;
  console.log(name, JSON.stringify(r));
  await context.close();
}

async function openAndRecord(page) {
  const panel = await toBuilder(page);
  await panel.locator('[data-action="toggle-suggest"]').click();
  const said = await record(panel);
  return { panel, said, ask: panel.getByRole('button', { name: 'Show suggestions' }) };
}
const final = (page) => page.waitForFunction(() => !/Finding/.test(document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? 'Finding'), null, { timeout: 40_000 });

try {
  // 2.9 s and 3.1 s re-reads that bring the new ingredient
  for (const delay of [2900, 3100, 2900, 3100]) {
    await scenario(`edge ${delay} ms`, async ({ page, catalog, r, at }) => {
      let phase = 'load';
      await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
        if (phase === 'load') return route.fulfill({ json: catalog.slice(1) });
        await sleep(delay);
        return route.fulfill({ json: catalog }).catch(() => undefined);
      });
      await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (route) => route.fulfill({ json: { source: 'model', suggestions: [bowl('Needs the first', [catalog[0].id, catalog[1].id]), bowl('Known', [catalog[1].id])] } }));
      const { panel, said, ask } = await openAndRecord(page);
      phase = 'ask';
      const t = at();
      await ask.click();
      await final(page);
      r.answerShownAfterPress = `${at() - t} ms`;
      await sleep(4000);
      r.cards = await panel.locator('[data-testid="suggestion"] h3').allInnerTexts();
      r.said = await said();
      r.builderKnowsFirst = await page.locator(`[data-category] li[data-slug="${catalog[0].slug}"]`).count();
    });
  }
  // hang 5 s, then a late answer with the new ingredient: does it change anything?
  await scenario('hang then late answer', async ({ page, catalog, r, at }) => {
    let phase = 'load';
    await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
      if (phase === 'load') return route.fulfill({ json: catalog.slice(1) });
      await sleep(5000);
      r.lateFulfil = `${at()} ms`;
      return route.fulfill({ json: catalog }).then(() => (r.lateFulfilResult = 'fulfilled'), (e) => (r.lateFulfilResult = String(e).slice(0, 80)));
    });
    let posts = 0;
    await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (route) => { posts += 1; return route.fulfill({ json: { source: 'model', suggestions: [bowl('Needs the first', [catalog[0].id, catalog[1].id]), bowl('Known', [catalog[1].id])] } }); });
    const { panel, said, ask } = await openAndRecord(page);
    phase = 'ask';
    const t = at();
    await ask.click();
    await final(page);
    r.answerShownAfterPress = `${at() - t} ms`;
    r.cardsAtAnswer = await panel.locator('[data-testid="suggestion"] h3').allInnerTexts();
    await sleep(4000);
    r.cardsAfterLateAnswer = await panel.locator('[data-testid="suggestion"] h3').allInnerTexts();
    r.builderKnowsFirstAfterLateAnswer = await page.locator(`[data-category] li[data-slug="${catalog[0].slug}"]`).count();
    r.said = await said();
    phase = 'next';
    await ask.click();
    await sleep(1500);
    r.postsAfterNextPress = posts;
  });
  // guard: presses during the whole re-read and its limit send nothing; released after each ending
  for (const ending of ['fails', 'hangs', 'closed panel', 'changed choice']) {
    await scenario(`guard ${ending}`, async ({ page, catalog, r }) => {
      let phase = 'load';
      await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
        if (phase === 'load') return route.fulfill({ json: catalog });
        if (ending === 'fails') { await sleep(1000); return route.abort('connectionreset'); }
        await sleep(ending === 'hangs' ? 60_000 : 2000);
        return route.fulfill({ json: catalog }).catch(() => undefined);
      });
      let posts = 0;
      await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (route) => { posts += 1; return route.fulfill({ json: { source: 'model', suggestions: [bowl('Unknown', [catalog[0].id, X]), bowl('Known', [catalog[1].id])] } }); });
      const { panel, said, ask } = await openAndRecord(page);
      phase = 'ask';
      const answered = page.waitForResponse((res) => new URL(res.url()).pathname === '/api/v1/ai/bowl-suggestions');
      await ask.click();
      await answered;
      const clicks = [];
      for (const ms of [300, 900, 1800, 2600]) {
        await sleep(ms - (clicks.at(-1) ?? 0));
        if (ending === 'closed panel' && ms === 300) await panel.locator('[data-action="toggle-suggest"]').click();
        if (ending === 'changed choice' && ms === 300) { await panel.locator('input[type="range"]').focus(); await page.keyboard.press('ArrowRight'); }
        if (ending !== 'closed panel') await ask.evaluate((b) => b.click());
        clicks.push(ms);
      }
      await final(page);
      r.postsDuringReread = posts;
      r.status = await statusText(page);
      r.said = await said();
      if (ending === 'closed panel') await panel.locator('[data-action="toggle-suggest"]').click();
      await ask.evaluate((b) => b.click());
      await sleep(1500);
      r.postsAfterNextPress = posts;
    });
  }
  // a page left during the re-read: come back, the next press goes through
  await scenario('guard page left', async ({ page, catalog, r }) => {
    let phase = 'load';
    await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
      if (phase === 'load') return route.fulfill({ json: catalog });
      await sleep(60_000);
      return route.fulfill({ json: catalog }).catch(() => undefined);
    });
    let posts = 0;
    await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (route) => { posts += 1; return route.fulfill({ json: { source: 'model', suggestions: [bowl('Unknown', [catalog[0].id, X])] } }); });
    const { ask } = await openAndRecord(page);
    phase = 'ask';
    await ask.click();
    await page.waitForResponse((res) => new URL(res.url()).pathname === '/api/v1/ai/bowl-suggestions');
    await page.getByRole('banner').getByRole('link', { name: 'Menu', exact: true }).click({ timeout: 3000 }).catch(() => page.goBack());
    await sleep(4000);
    phase = 'load';
    const back = await openAndRecord(page);
    phase = 'ask2';
    await back.ask.click();
    await sleep(5000);
    r.postsAfterReturnPress = posts;
    r.status = await statusText(page);
  });
  // the builder's own first load is slow (8 s) and the customer asks before it lands
  for (const firstLoad of [8000, 5000]) {
    await scenario(`slow first load ${firstLoad} ms`, async ({ page, catalog, r, at }) => {
      let n = 0;
      await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
        n += 1;
        const mine = n;
        if (mine === 1) await sleep(firstLoad);
        r[`read${mine}FulfilledAt`] = `${at()} ms`;
        return route.fulfill({ json: catalog }).catch(() => undefined);
      });
      await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
      const panel = page.getByTestId('ai-suggest');
      await panel.locator('[data-action="toggle-suggest"]').click();
      const said = await record(panel);
      const t = at();
      await panel.getByRole('button', { name: 'Show suggestions' }).click();
      await final(page);
      r.pressAt = `${t} ms`;
      r.answerShownAt = `${at()} ms`;
      r.statusAtAnswer = await statusText(page);
      await sleep(Math.max(0, firstLoad + 6000 - at()));
      r.at = `${at()} ms`;
      r.builderRows = await page.locator('[data-category] li[data-slug]').count();
      r.builderLine = await page.locator('main p[role="status"], main p[role="alert"]').allInnerTexts().catch(() => []);
      r.ingredientRequests = n;
      r.said = await said();
      await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
      await sleep(2000);
      r.builderRowsAfterFocus = await page.locator('[data-category] li[data-slug]').count();
      r.ingredientRequestsAfterFocus = n;
    });
  }
} finally {
  await browser.close();
}
writeFileSync(`${L}/30-bound-${ONLY.map((o) => o.replace(/\W+/g, '')).join('-') || 'all'}.json`, JSON.stringify(out, null, 1));
