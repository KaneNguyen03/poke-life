// N9: the status region open and closed: accessibility tree, focus, and what enters it for each kind of answer.
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, record } from './lib.mjs';
const L = '<scratch>/live';
const label = process.argv[2] ?? 'head';
const problem = (status, code, title) => ({ type: 'about:blank', title, status, code, detail: title, traceId: 't' });
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const KINDS = {
  cards: { status: 200, json: { source: 'model', suggestions: [{ name: 'Sunny tofu', reason: 'Light.', items: [], kcal: 612, priceVnd: 99_000 }] } },
  empty: { status: 200, json: { source: 'fallback', suggestions: [] } },
  limited: { status: 429, json: problem(429, 'RATE_LIMITED', 'Too many requests') },
  failed: { status: 500, json: problem(500, 'INTERNAL', 'Internal') },
};
async function axStatus(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const text = (n) => (n.childIds ?? []).map((id) => byId.get(id)).filter(Boolean).map((c) => (c.role?.value === 'StaticText' ? c.name?.value : text(c))).join('');
  const st = nodes.filter((n) => n.role?.value === 'status' && !n.ignored);
  await cdp.detach();
  return st.map((n) => ({ name: n.name?.value ?? '', text: text(n), focusable: (n.properties ?? []).find((p) => p.name === 'focusable')?.value?.value ?? false, live: (n.properties ?? []).find((p) => p.name === 'live')?.value?.value }));
}
const out = { label, kinds: {} };
const browser = await chromium.launch();
try {
  for (const [kind, reply] of Object.entries(KINDS)) {
    for (const mode of ['open', 'closed']) {
      const { context, page } = await newShop(browser);
      const panel = await toBuilder(page);
      const toggle = panel.locator('[data-action="toggle-suggest"]');
      const r = {};
      r.axClosedFresh = await axStatus(page);
      await toggle.click();
      r.axOpenFresh = await axStatus(page);
      const said = await record(panel);
      let release;
      const held = new Promise((res) => (release = res));
      await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', async (route) => {
        await held;
        await route.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.json) });
      });
      await panel.getByRole('button', { name: 'Show suggestions' }).click();
      await page.waitForTimeout(300);
      if (mode === 'closed') await toggle.click();
      r.expanded = await toggle.getAttribute('aria-expanded');
      release();
      await page.waitForTimeout(1500);
      r.saidOnArrival = await said();
      r.ax = await axStatus(page);
      r.visibleCards = await panel.getByTestId('suggestion').count();
      if (mode === 'closed') {
        await toggle.click();
        await page.waitForTimeout(500);
        r.saidAfterOpen = await said();
      }
      await toggle.click();
      await page.waitForTimeout(300);
      await toggle.click();
      await page.waitForTimeout(500);
      r.saidAfterCloseOpen = await said();
      // keyboard: with the panel closed, Tab from the toggle must leave the panel
      if ((await toggle.getAttribute('aria-expanded')) === 'true') await toggle.click();
      await toggle.focus();
      await page.keyboard.press('Tab');
      r.tabFromClosedToggle = await page.evaluate(() => {
        const a = document.activeElement;
        const inPanel = a?.closest('[data-testid="ai-suggest"]');
        return { inPanel: Boolean(inPanel), tag: a?.tagName, text: (a?.textContent ?? '').trim().slice(0, 40) };
      });
      out.kinds[`${kind}/${mode}`] = r;
      await context.close();
    }
  }
  // changed (open only: the form is hidden when closed), and the language switch, open and closed
  for (const mode of ['open', 'closed']) {
    const { context, page } = await newShop(browser);
    const panel = await toBuilder(page);
    const toggle = panel.locator('[data-action="toggle-suggest"]');
    await toggle.click();
    await page.route((u) => u.pathname === '/api/v1/ai/bowl-suggestions', (route) => route.fulfill({ json: KINDS.cards.json }));
    await panel.getByRole('button', { name: 'Show suggestions' }).click();
    await panel.getByTestId('suggestion').first().waitFor();
    const said = await record(panel);
    const r = {};
    if (mode === 'open') {
      await panel.locator('input[type="range"]').focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(400);
      r.saidAfterSliderMove = await said();
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(400);
      r.saidAfterSliderBack = await said();
    } else {
      await toggle.click();
    }
    await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: 'vi' }).click();
    await page.waitForTimeout(500);
    r.saidAfterLanguageSwitch = await said();
    r.languageLineVisible = await panel.locator('p', { hasText: 'tiếng Anh' }).count();
    out.kinds[`changed+language/${mode}`] = r;
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${L}/30-n9-${label}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
