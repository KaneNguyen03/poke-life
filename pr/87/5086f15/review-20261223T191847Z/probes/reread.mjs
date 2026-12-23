// N2 re-read edge cases on the head build, with the browser's network routed.
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, record } from './lib.mjs';
const L = '<scratch>/live';
const X = '00000000-0000-4000-8000-000000000999';
const out = {};
const browser = await chromium.launch();
const bowl = (name, ids) => ({ name, reason: 'Fresh.', items: ids.map((ingredientId) => ({ ingredientId, portions: 1 })), kcal: 640, priceVnd: 120_000 });

const ONLY = process.argv.slice(2);
async function scenario(name, { ingredients, answer, suggestDelay = 0, during }) {
  if (ONLY.length && !ONLY.some((o) => name.startsWith(o))) return;
  const { context, page } = await newShop(browser);
  const t0 = Date.now();
  const log = [];
  const catalog = await (await page.request.get('/api/v1/ingredients')).json();
  const state = { phase: 'load', catalog };
  await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
    const n = log.filter((l) => l.includes('GET')).length;
    log.push(`${Date.now() - t0} ms GET ingredients #${n + 1} (${state.phase})`);
    await ingredients(route, state);
  });
  await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', async (route) => {
    log.push(`${Date.now() - t0} ms POST suggestions`);
    if (suggestDelay) await new Promise((r) => setTimeout(r, suggestDelay));
    await route.fulfill({ json: answer(state) });
    log.push(`${Date.now() - t0} ms suggestions answered`);
  });
  const panel = await toBuilder(page);
  await panel.locator('[data-action="toggle-suggest"]').click();
  state.phase = 'ask';
  const said = await record(panel);
  const ask = panel.getByRole('button', { name: 'Show suggestions' });
  await ask.click();
  if (during) await during(page, panel, state, log, t0);
  const r = { log };
  await page.waitForFunction(() => !/Finding/.test(document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? ''), null, { timeout: 30_000 }).catch(() => (r.stillLoadingAfter30s = true));
  r.finalAt = `${Date.now() - t0} ms`;
  await page.waitForTimeout(8000);
  r.status = await panel.getByRole('status').innerText();
  r.said = await said();
  r.cards = await panel.locator('[data-testid="suggestion"] h3').allInnerTexts();
  r.gets = log.filter((l) => l.includes('GET') && !l.includes('(load)')).length;
  r.posts = log.filter((l) => l.includes('POST')).length;
  if (r.stillLoadingAfter30s) {
    await ask.click({ force: true });
    await page.waitForTimeout(1500);
    r.postsAfterSecondPress = log.filter((l) => l.includes('POST')).length;
    r.askAriaDisabled = await ask.getAttribute('aria-disabled');
  }
  out[name] = r;
  console.log(name, JSON.stringify(r));
  await context.close();
}
const pass = (route, state) => route.fulfill({ json: state.catalog });
const firstTwo = (state) => state.catalog.slice(0, 2).map((i) => i.id);
try {
  await scenario('fails (500 on every re-read)', {
    ingredients: (route, state) => (state.phase === 'load' ? pass(route, state) : route.fulfill({ status: 500, json: { type: 'about:blank', title: 'x', status: 500, code: 'INTERNAL', detail: 'x', traceId: 't' } })),
    answer: (s) => ({ source: 'model', suggestions: [bowl('Known A', firstTwo(s)), bowl('Unknown B', [...firstTwo(s), X]), bowl('Known C', firstTwo(s).reverse())] }),
  });
  await scenario('slow (re-read takes 6 s)', {
    ingredients: async (route, state) => { if (state.phase !== 'load') await new Promise((r) => setTimeout(r, 6000)); await pass(route, state); },
    answer: (s) => ({ source: 'model', suggestions: [bowl('Known A', firstTwo(s)), bowl('Unknown B', [...firstTwo(s), X])] }),
  });
  await scenario('hangs (re-read never answers)', {
    ingredients: async (route, state) => { if (state.phase === 'load') return pass(route, state); await new Promise(() => {}); },
    answer: (s) => ({ source: 'model', suggestions: [bowl('Known A', firstTwo(s)), bowl('Unknown B', [...firstTwo(s), X])] }),
  });
  await scenario('still unknown, all three cards dropped', {
    ingredients: pass,
    answer: (s) => ({ source: 'model', suggestions: [bowl('U1', [...firstTwo(s), X]), bowl('U2', [X]), bowl('U3', [firstTwo(s)[0], X])] }),
  });
  await scenario('builder refetch on focus brings the new ingredient while the ask is in flight (closure check)', {
    ingredients: (route, state) => route.fulfill({ json: state.phase === 'load' ? state.catalog.slice(1) : state.catalog }),
    answer: (s) => ({ source: 'model', suggestions: [bowl('Needs the first', [s.catalog[0].id, s.catalog[1].id])] }),
    suggestDelay: 3000,
    during: async (page) => {
      await page.waitForTimeout(800);
      await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
    },
  });
  await scenario('answer arrives while a focus refetch is in flight', {
    ingredients: async (route, state) => {
      if (state.phase === 'load') return route.fulfill({ json: state.catalog.slice(1) });
      await new Promise((r) => setTimeout(r, 2500));
      await route.fulfill({ json: state.catalog });
    },
    answer: (s) => ({ source: 'model', suggestions: [bowl('Needs the first', [s.catalog[0].id, s.catalog[1].id])] }),
    suggestDelay: 1200,
    during: async (page) => {
      await page.waitForTimeout(300);
      await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
    },
  });
  await scenario('the target changes while the re-read is in flight', {
    ingredients: async (route, state) => { if (state.phase !== 'load') await new Promise((r) => setTimeout(r, 4000)); await pass(route, state); },
    answer: (s) => ({ source: 'model', suggestions: [bowl('Unknown B', [...firstTwo(s), X]), bowl('Known A', firstTwo(s))] }),
    during: async (page, panel) => {
      await page.waitForTimeout(1500);
      await panel.locator('input[type="range"]').focus();
      await page.keyboard.press('ArrowRight');
    },
  });
} finally {
  await browser.close();
}
writeFileSync(`${L}/31-reread-head-${ONLY.map((o) => o.slice(0, 6)).join('-') || 'all'}.json`, JSON.stringify(out, null, 1));
