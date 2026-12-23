import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, SUGGEST, CAP, OUT, isSuggest, newContext, trackSuggest, startDemo, toBuilder, openPanel, setTarget, setLocale, readCards, readBuilder, statusOf, settle, recordSaid } from './lib.mjs';

const results = {};
const say = (k, v) => { results[k] = v; console.log(k, JSON.stringify(v).slice(0, 700)); };
const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const browser = await chromium.launch();
const problem = (status, code) => JSON.stringify({ type: 'about:blank', title: code, status, code, detail: code, traceId: 'qa' });

// Item 2: the ref guard after each kind of answer.
{
  const ctx = await newContext(browser, '198.51.100.131');
  const page = await ctx.newPage();
  const sent = trackSuggest(page);
  await startDemo(page); await toBuilder(page); await openPanel(page);
  let mode = 'ok'; let hold = 0;
  await page.route(isSuggest, async (route) => {
    if (hold) await new Promise((r) => setTimeout(r, hold));
    if (mode === '500') return route.fulfill({ status: 500, contentType: 'application/problem+json', body: problem(500, 'INTERNAL') });
    if (mode === '429') return route.fulfill({ status: 429, contentType: 'application/problem+json', body: problem(429, 'RATE_LIMITED') });
    if (mode === 'abort') return route.abort('connectionreset');
    return route.fulfill({ json: real.en });
  });
  const press = async () => { await page.locator('[data-action="ask"]').click({ force: true }); await settle(page); };
  const guard = {};
  await page.evaluate(() => { const b = document.querySelector('[data-action="ask"]'); b.click(); b.click(); });
  await settle(page); await page.waitForTimeout(500);
  guard['two click() in one task'] = sent.length;
  for (const m of ['500', '429', 'abort']) {
    mode = m; const n0 = sent.length; await press();
    const after = (await statusOf(page)).answer;
    mode = 'ok'; await press();
    guard[`after ${m}: first press -> ${after}; second press sends`] = sent.length - n0 - 1;
  }
  hold = 2000; const n1 = sent.length;
  await page.locator('[data-action="ask"]').click();
  await page.locator('[data-action="toggle-suggest"]').click(); await page.locator('[data-action="toggle-suggest"]').click();
  await page.locator('[data-action="ask"]').click({ force: true });
  await settle(page); await page.waitForTimeout(300);
  const duringCloseOpen = sent.length - n1;
  hold = 0; await press();
  guard['closed and opened while loading: presses during loading send'] = duringCloseOpen;
  guard['then a press after the answer sends'] = sent.length - n1 - duringCloseOpen;
  say('item2-guard', guard);
  await ctx.close();
}

// Item 3: stale cards, against the real API.
{
  const ctx = await newContext(browser, '198.51.100.132');
  const page = await ctx.newPage();
  const sent = trackSuggest(page);
  await startDemo(page); await toBuilder(page);
  const panel = await openPanel(page);
  await setTarget(page, 700);
  await page.locator('[data-action="ask"]').click(); await settle(page);
  const before = await readCards(page);
  const n0 = sent.length;
  const said = await recordSaid(page);
  await page.locator('[data-diet="vegan"]').click();
  await setTarget(page, 450);
  await page.waitForTimeout(400);
  const changed = { cards: await panel.getByTestId('suggestion').count(), useButtons: await panel.locator('[data-action="use"]').count(), status: await statusOf(page), said: await said(), requests: sent.length - n0 };
  await page.locator('[data-testid="ai-suggest"]').screenshot({ path: `${CAP}/s2-changed-1440-light-en.png` });
  const said2 = await recordSaid(page);
  await setTarget(page, 700);
  await page.locator('[data-diet="vegan"]').click();
  await page.waitForTimeout(400);
  const back = await readCards(page);
  say('item3-stale', { changed, back: { same: JSON.stringify(back) === JSON.stringify(before), cards: back.length, said: await said2(), requests: sent.length - n0 } });

  // Focus held on a card's button while the choice changes (by script: a person must focus the slider first).
  await panel.getByTestId('suggestion').nth(1).locator('[data-action="use"]').focus();
  const held = await page.evaluate(async () => {
    const slider = document.querySelector('[data-testid="ai-suggest"] input[type="range"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(slider, '725');
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    const a = document.activeElement;
    return { activeElement: a === document.body ? 'body' : `${a.tagName} ${a.getAttribute('data-action') ?? ''}`, status: document.querySelector('[data-testid="ai-suggest"] [role="status"]').textContent };
  });
  // Change and press in one task (script only).
  await setTarget(page, 700);
  await page.waitForTimeout(300);
  const empty = await readBuilder(page);
  const sameTask = await page.evaluate(async () => {
    const slider = document.querySelector('[data-testid="ai-suggest"] input[type="range"]');
    const use = document.querySelectorAll('[data-testid="suggestion"] [data-action="use"]')[0];
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(slider, '725');
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    use?.click();
    await new Promise((r) => setTimeout(r, 300));
    return { cardsAfter: document.querySelectorAll('[data-testid="suggestion"]').length };
  });
  const loaded = await readBuilder(page);
  // Keyboard path: from a card's button to the slider.
  await setTarget(page, 700); await page.waitForTimeout(200);
  await panel.getByTestId('suggestion').first().locator('[data-action="use"]').focus();
  let steps = 0;
  while (steps < 12 && !(await page.evaluate(() => document.activeElement?.type === 'range'))) { await page.keyboard.press('Shift+Tab'); steps += 1; }
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const kb = await page.evaluate(() => ({ active: document.activeElement?.type, cards: document.querySelectorAll('[data-testid="suggestion"]').length }));
  say('item3-focus', { heldFocusThenScriptChange: held, sameTaskChangeAndPress: { builderBefore: empty, cardsAfter: sameTask.cardsAfter, builderAfter: loaded }, keyboard: { shiftTabsToSlider: steps, ...kb } });

  // A request in flight when the choice changes.
  await setTarget(page, 700); await page.waitForTimeout(200);
  await page.route(isSuggest, async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.fallback(); });
  const said3 = await recordSaid(page);
  const n1 = sent.length;
  await page.locator('[data-action="ask"]').click();
  await page.waitForTimeout(300);
  await page.locator('[data-diet="no-seafood"]').click();
  await page.waitForTimeout(3500);
  const arrived = { status: await statusOf(page), cards: await panel.getByTestId('suggestion').count(), said: await said3(), requests: sent.length - n1, statuses: sent.slice(n1).map((e) => e.status) };
  await page.locator('[data-diet="no-seafood"]').click(); await page.waitForTimeout(300);
  say('item3-inflight', { arrived, afterUndoingChoice: { status: await statusOf(page), cards: await panel.getByTestId('suggestion').count() } });
  await page.unroute(isSuggest);
  await ctx.close();
}

// Item 4: lang both ways (real answers replayed), and what differs from the page language.
{
  const ctx = await newContext(browser, '198.51.100.133');
  const page = await ctx.newPage();
  const sent = trackSuggest(page);
  await startDemo(page); await toBuilder(page);
  const panel = await openPanel(page);
  const model = (loc) => ({ source: 'model', suggestions: real[loc].suggestions.map((s, i) => ({ ...s, reason: loc === 'en' ? `Reason ${i + 1} in English.` : `Lý do ${i + 1} bằng tiếng Việt.` })) });
  let serve = 'en';
  await page.route(isSuggest, (route) => route.fulfill({ json: model(serve) }));
  const langs = async () => page.evaluate(() => {
    const page = document.documentElement.lang;
    const root = document.querySelector('[data-testid="ai-suggest"]');
    const other = [...root.querySelectorAll('[lang]')].filter((e) => e.getAttribute('lang') !== page).map((e) => `${e.tagName}:${e.getAttribute('lang')}:${e.textContent.slice(0, 24)}`);
    const line = [...root.querySelectorAll('p')].find((p) => /suggestions are in|gợi ý này bằng/.test(p.textContent))?.textContent ?? null;
    return { page, otherLang: other, line };
  });
  const out = {};
  for (const [from, to] of [['en', 'vi'], ['vi', 'en']]) {
    await setLocale(page, from); serve = from;
    await page.locator('[data-action="ask"]').click(); await settle(page);
    const n0 = sent.length;
    await setLocale(page, to); await page.waitForTimeout(400);
    out[`${from} to ${to}`] = { ...(await langs()), cards: await readCards(page), requestsOnSwitch: sent.length - n0 };
    await page.locator('[data-testid="ai-suggest"]').screenshot({ path: `${CAP}/s3-asked-${from}-page-${to}-1440-light.png` });
  }
  say('item4-lang', out);
  await ctx.close();
}
writeFileSync(`${OUT}/probe-fix.json`, `${JSON.stringify(results, null, 2)}\n`);
await browser.close();
