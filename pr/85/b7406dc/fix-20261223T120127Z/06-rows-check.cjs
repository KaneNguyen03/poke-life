const { createRequire } = require('node:module');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = createRequire(join(process.env.REPO, 'package.json'))('playwright');

const out = process.env.OUT;
const mode = process.env.MODE;
mkdirSync(out, { recursive: true });

function brokenLayout(section) {
  const split = [];
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const word of (node.textContent ?? '').matchAll(/[^ \n]+/g)) {
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.bottom))).size > 1) split.push(word[0]);
    }
  }
  const outside = [...section.querySelectorAll('*')]
    .filter((el) => {
      const box = (el.parentElement?.closest('li') ?? section).getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5);
    })
    .map((el) => `${el.tagName} ${el.textContent.slice(0, 24)}`);
  const page = document.documentElement;
  return { sideways: page.scrollWidth - page.clientWidth, split, outside };
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: `http://localhost:${process.env.WEB}`,
    extraHTTPHeaders: { 'cf-connecting-ip': process.env.IP },
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  const catalog = await (await page.request.get('/api/v1/ingredients')).json();
  const bowl = (name, part) => ({
    name,
    reason: '700 kcal, for a 700 kcal target.',
    items: catalog.filter((_, i) => i % 3 === part).map(({ id }, i) => ({ ingredientId: id, portions: i === 0 ? 2 : 1 })),
    kcal: 700,
    priceVnd: 182000,
  });
  await page.route('**/api/v1/ai/bowl-suggestions', (route) =>
    route.fulfill({ json: { source: 'fallback', suggestions: [bowl('Salmon bowl', 0), bowl('Shrimp & Tofu bowl', 1), bowl('Tuna bowl', 2)] } }),
  );
  await page.addStyleTag({ content: '[aria-label="Support chat"], [aria-label="Trò chuyện hỗ trợ"] { visibility: hidden !important; }' });
  const panel = page.getByTestId('ai-suggest');
  await panel.locator('[data-action="toggle-suggest"]').click();
  const lang = (l) => page.getByRole('group', { name: /Language|Ngôn ngữ/ }).locator(`button[lang="${l}"]`).click();
  const rows = [];
  for (const l of ['en', 'vi']) {
    await lang(l);
    await panel.locator('[data-action="ask"]').click();
    await panel.getByTestId('suggestion').nth(2).waitFor();
    await page.waitForTimeout(300);
    if (mode === 'shots') {
      for (const width of [1440, 390])
        for (const scheme of ['light', 'dark']) {
          await page.setViewportSize({ width, height: 900 });
          await page.emulateMedia({ colorScheme: scheme });
          await page.waitForTimeout(250);
          await panel.screenshot({ path: join(out, `section-${l}-${width}-${scheme}.png`), animations: 'disabled' });
        }
    } else {
      for (const width of [320, 340, 360, 375, 390])
        for (const size of [100, 150, 175, 200]) {
          await page.setViewportSize({ width, height: 844 });
          await page.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, size);
          await page.waitForTimeout(80);
          rows.push({ lang: l, width, size, ...(await panel.evaluate(brokenLayout)) });
          if (width === 320 && size === 200) {
            await panel.getByTestId('suggestion').first().scrollIntoViewIfNeeded();
            await page.screenshot({ path: join(out, `rows-${l}-320-200.png`) });
          }
        }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  if (mode !== 'shots') writeFileSync(join(out, 'large-text.json'), JSON.stringify(rows, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
