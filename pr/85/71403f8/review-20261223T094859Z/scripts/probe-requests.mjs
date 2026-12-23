import { writeFileSync } from 'node:fs';
import {
  chromium, WEB, SUGGEST, newContext, trackSuggest, startDemo, toBuilder, openPanel, setTarget, readCards,
} from './lib.mjs';

const OUT = '<scratch>/out/probe-requests.json';
const results = [];
const isSuggest = (url) => url.pathname === SUGGEST;
const browser = await chromium.launch();

async function recordSaid(page) {
  await page.evaluate(() => {
    window.__said = [];
    const region = document.querySelector('[data-testid="ai-suggest"] [role="status"]');
    if (region) new MutationObserver(() => window.__said.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => window.__said);
}
const statusOf = (page) => page.locator('[data-testid="ai-suggest"] [role="status"]').textContent().catch(() => null);
const settle = (page) => page.waitForFunction(() => document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.getAttribute('data-answer') !== 'loading', null, { timeout: 15_000 });

async function step(name, sent, fn, extra = {}) {
  const before = sent.length;
  const info = (await fn()) ?? {};
  await new Promise((r) => setTimeout(r, extra.wait ?? 1500));
  const row = { case: name, requests: sent.length - before, statuses: sent.slice(before).map((e) => e.status), ...info };
  results.push(row);
  console.log(JSON.stringify(row));
}

// Context A: one demo customer, real API.
{
  const context = await newContext(browser, '198.51.100.31');
  const page = await context.newPage();
  const sent = trackSuggest(page);
  await startDemo(page);
  await step('page loads (/build, signed in)', sent, async () => { await toBuilder(page); await page.waitForLoadState('networkidle'); });
  await step('reload /build', sent, async () => { await page.reload(); await page.getByTestId('ai-suggest').waitFor(); await page.waitForLoadState('networkidle'); });
  await step('panel opens', sent, async () => { await openPanel(page); });
  await step('panel closes and reopens', sent, async () => {
    const t = page.locator('[data-action="toggle-suggest"]'); await t.click(); await t.click();
  });
  await step('slider moves (keyboard 24 presses, Home, End, PageUp, PageDown)', sent, async () => {
    const s = page.locator('[data-testid="ai-suggest"] input[type="range"]');
    await s.focus();
    const seen = [];
    for (let i = 0; i < 12; i += 1) { await page.keyboard.press('ArrowRight'); }
    seen.push(['12x ArrowRight', await s.inputValue()]);
    for (let i = 0; i < 12; i += 1) { await page.keyboard.press('ArrowLeft'); }
    seen.push(['12x ArrowLeft', await s.inputValue()]);
    await page.keyboard.press('ArrowUp'); seen.push(['ArrowUp', await s.inputValue()]);
    await page.keyboard.press('ArrowDown'); seen.push(['ArrowDown', await s.inputValue()]);
    await page.keyboard.press('PageUp'); seen.push(['PageUp', await s.inputValue()]);
    await page.keyboard.press('PageDown'); seen.push(['PageDown', await s.inputValue()]);
    await page.keyboard.press('End'); seen.push(['End', await s.inputValue(), await s.getAttribute('aria-valuetext')]);
    await page.keyboard.press('Home'); seen.push(['Home', await s.inputValue(), await s.getAttribute('aria-valuetext')]);
    return { keys: seen };
  });
  await step('slider dragged by mouse', sent, async () => {
    const s = page.locator('[data-testid="ai-suggest"] input[type="range"]');
    const box = await s.boundingBox();
    await page.mouse.move(box.x + 5, box.y + box.height / 2); await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2, { steps: 10 }); await page.mouse.up();
    return { value: await s.inputValue() };
  });
  await step('chips toggle (each on, each off)', sent, async () => {
    for (const d of ['vegetarian', 'vegan', 'no-seafood']) await page.locator(`[data-diet="${d}"]`).click();
    for (const d of ['vegetarian', 'vegan', 'no-seafood']) await page.locator(`[data-diet="${d}"]`).click();
  });
  await setTarget(page, 700);
  const said = await recordSaid(page);
  await step('"Show suggestions" pressed once', sent, async () => { await page.locator('[data-action="ask"]').click(); await settle(page); return { status: await statusOf(page), said: await said() }; });
  await step('language switches EN to VI to EN with cards shown', sent, async () => {
    await page.locator('header button[lang="vi"]').click();
    await page.waitForTimeout(500);
    const vi = { status: await statusOf(page), cards: await readCards(page.getByTestId('ai-suggest')), htmlLang: await page.getAttribute('html', 'lang'), cardLang: await page.getByTestId('suggestion').first().evaluate((el) => el.closest('[lang]')?.getAttribute('lang')) };
    await page.screenshot({ path: '<home-path>', fullPage: false });
    await page.locator('header button[lang="en"]').click();
    return { vi };
  });
  await step('theme switches light to dark to light', sent, async () => {
    await page.emulateMedia({ colorScheme: 'dark' }); await page.waitForTimeout(300); await page.emulateMedia({ colorScheme: 'light' });
  });
  await step('"Use this bowl" pressed', sent, async () => { await page.getByTestId('suggestion').nth(1).locator('[data-action="use"]').click(); });
  await page.waitForTimeout(61_000);
  await step('"Show suggestions" double-clicked', sent, async () => { await page.locator('[data-action="ask"]').dblclick(); await settle(page); });
  await step('"Show suggestions" pressed by Enter 3 times fast', sent, async () => {
    await page.locator('[data-action="ask"]').focus();
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    await settle(page);
  });
  await step('"Show suggestions" clicked twice in one task (script)', sent, async () => {
    await page.evaluate(() => { const b = document.querySelector('[data-action="ask"]'); b.click(); b.click(); });
    await settle(page);
    return { status: await statusOf(page) };
  });
  const said429 = await recordSaid(page);
  await step('a 429 comes back (no retry within 10 s)', sent, async () => {
    await page.locator('[data-action="ask"]').click(); await settle(page);
    return { status: await statusOf(page), said: await said429(), cardsShown: await page.getByTestId('suggestion').count() };
  }, { wait: 10_000 });
  await step('sign out', sent, async () => { await page.getByRole('button', { name: 'Sign out' }).click(); await page.waitForTimeout(800); return { panel: (await page.getByTestId('ai-suggest').innerText()).slice(0, 200) }; });
  await step('sign in again (Try the demo, then /build)', sent, async () => { await startDemo(page); await toBuilder(page); await page.waitForLoadState('networkidle'); });
  await step('register a new account, then /build', sent, async () => {
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto(`${WEB}/register`);
    await page.getByLabel('Name').fill('QA probe');
    await page.getByLabel('Email').fill(`qa-probe-${Date.now()}@example.test`);
    await page.getByLabel('Password').fill('correct-horse-battery');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForTimeout(1500);
    await toBuilder(page);
    await page.waitForLoadState('networkidle');
    return { panelHasForm: await page.locator('[data-testid="ai-suggest"] [data-action="toggle-suggest"]').count() };
  });
  await context.close();
}

// Context B: mocked failures, slow answers.
{
  const context = await newContext(browser, '198.51.100.32');
  const page = await context.newPage();
  const sent = trackSuggest(page);
  await startDemo(page);
  await toBuilder(page);
  await openPanel(page);
  let mode = 'pass';
  let hold = 0;
  await page.route(isSuggest, async (route) => {
    if (hold) await new Promise((r) => setTimeout(r, hold));
    if (mode === '500') return route.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal', status: 500, code: 'INTERNAL' }) });
    if (mode === 'drop') return route.abort('internetdisconnected');
    if (mode === 'bad') return route.fulfill({ json: { source: 'model', suggestions: [{ name: 'x' }] } });
    return route.fallback();
  });
  let said = await recordSaid(page);
  mode = '500';
  await step('a 500 comes back (no retry within 10 s)', sent, async () => { await page.locator('[data-action="ask"]').click(); await settle(page); return { status: await statusOf(page), said: await said(), cls: await page.locator('[data-testid="ai-suggest"] [role="status"]').getAttribute('class') }; }, { wait: 10_000 });
  mode = 'drop';
  said = await recordSaid(page);
  await step('the network drops (no retry within 10 s)', sent, async () => { await page.locator('[data-action="ask"]').click(); await settle(page); return { status: await statusOf(page), said: await said() }; }, { wait: 10_000 });
  mode = 'bad';
  await step('a malformed 200 comes back', sent, async () => { await page.locator('[data-action="ask"]').click(); await settle(page); return { status: await statusOf(page) }; });
  mode = 'pass';
  hold = 4000;
  said = await recordSaid(page);
  await step('slow answer: pressed again while loading', sent, async () => {
    await page.locator('[data-action="ask"]').click();
    await page.waitForTimeout(500);
    const during = { status: await statusOf(page), ariaDisabled: await page.locator('[data-action="ask"]').getAttribute('aria-disabled') };
    await page.locator('[data-action="ask"]').click();
    await settle(page);
    return { during, after: await statusOf(page), said: await said() };
  });
  said = await recordSaid(page);
  await step('slow answer arrives after the panel was closed', sent, async () => {
    await page.locator('[data-action="ask"]').click();
    await page.waitForTimeout(300);
    await page.locator('[data-action="toggle-suggest"]').click();
    await page.waitForTimeout(5000);
    const closed = { said: await said(), statusText: await statusOf(page), cardsWhileClosed: await page.getByTestId('suggestion').count() };
    await page.locator('[data-action="toggle-suggest"]').click();
    return { closed, reopened: { status: await statusOf(page), cards: await page.getByTestId('suggestion').count(), saidAfterReopen: await said() } };
  });
  await step('slow answer arrives after moving to another page', sent, async () => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.locator('[data-action="ask"]').click();
    await page.waitForTimeout(300);
    await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
    await page.waitForTimeout(5000);
    const url = new URL(page.url()).pathname;
    await toBuilder(page);
    return { url, pageErrors: errors, backOnBuilder: { open: await page.locator('[data-action="toggle-suggest"]').getAttribute('aria-expanded'), status: await statusOf(page) } };
  }, { wait: 3000 });
  await context.close();
}

writeFileSync(OUT, `${JSON.stringify(results, null, 2)}\n`);
await browser.close();
