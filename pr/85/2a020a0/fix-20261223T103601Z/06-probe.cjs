const { createRequire } = require('node:module');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = createRequire(join(process.env.REPO, 'package.json'))('playwright');

const out = process.env.OUT;
mkdirSync(out, { recursive: true });
const WIDTHS = [320, 340, 360, 375, 390];
const SIZES = [100, 150, 175, 200];

async function sweep(page, lang, rows) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    for (const size of SIZES) {
      await page.evaluate((s) => {
        document.documentElement.style.fontSize = `${s}%`;
      }, size);
      await page.waitForTimeout(60);
      const m = await page.evaluate(() => {
        const doc = document.documentElement;
        const panel = document.querySelector('[data-testid="ai-suggest"]');
        const wide = [...panel.querySelectorAll('*')]
          .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 0.5)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`);
        const spill = [...panel.querySelectorAll('[data-testid="suggestion"], form, [role="status"]')].flatMap((box) => {
          const b = box.getBoundingClientRect();
          return [...box.querySelectorAll('*')].filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.right > b.right + 0.5 || r.left < b.left - 0.5);
          }).map((el) => el.dataset.field ?? el.tagName.toLowerCase());
        });
        const broken = [...panel.querySelectorAll('[data-field="kcal"], [data-field="price"], [data-field="target"]')]
          .filter((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5 + 12)
          .map((el) => el.dataset.field);
        const split = [];
        const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const word of (node.textContent ?? '').matchAll(/[^ \n]+/g)) {
            const range = document.createRange();
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.bottom))).size > 1) split.push(word[0]);
          }
        }
        const outside = [...panel.querySelectorAll('*')].filter((el) => {
          const box = (el.parentElement?.closest('li[data-testid]') ?? panel).getBoundingClientRect();
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5);
        }).map((el) => el.tagName);
        return { sideways: doc.scrollWidth - doc.clientWidth, wide: wide.slice(0, 3), spill: spill.slice(0, 3), broken: [...new Set(broken)], split, outside };
      });
      rows.push({ lang, width, size, ...m });
      if (width === 320 && size === 200) {
        await page.getByTestId('suggestion').first().scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(out, `large-${lang}-320-200.png`) });
      }
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
}

async function targets(page, lang) {
  await page.setViewportSize({ width: 390, height: 844 });
  return page.evaluate((l) => {
    const panel = document.querySelector('[data-testid="ai-suggest"]');
    return [...panel.querySelectorAll('button, a, input')].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        lang: l,
        target: el.getAttribute('aria-label') ?? el.getAttribute('type') ?? el.textContent,
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
      };
    });
  }, lang);
}

async function rings(page) {
  const panel = page.getByTestId('ai-suggest');
  await panel.getByLabel('Calorie target').focus();
  await page.keyboard.press('Shift+Tab');
  const seen = [];
  for (let i = 0; i < 9; i += 1) {
    seen.push(
      await page.evaluate(() => {
        const el = document.activeElement;
        const s = getComputedStyle(el);
        return {
          target: el.getAttribute('aria-label') ?? el.getAttribute('type') ?? el.textContent,
          outline: `${s.outlineWidth} ${s.outlineStyle} offset ${s.outlineOffset} ${s.outlineColor}`,
        };
      }),
    );
    await page.keyboard.press('Tab');
  }
  return seen;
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
  const panel = page.getByTestId('ai-suggest');
  await panel.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  const slider = panel.getByLabel('Calorie target');
  await slider.focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
  await panel.getByRole('button', { name: 'Show suggestions' }).click();
  await panel.getByTestId('suggestion').nth(2).waitFor();
  const rows = [];
  await sweep(page, 'en', rows);
  const sizes = await targets(page, 'en');
  const ringsEn = await rings(page);
  await page.getByRole('group', { name: 'Language' }).locator('button[lang="vi"]').click();
  await panel.getByRole('button', { name: 'Xem gợi ý' }).click();
  await panel.getByText('Gợi ý cho').waitFor();
  await sweep(page, 'vi', rows);
  sizes.push(...(await targets(page, 'vi')));
  writeFileSync(join(out, 'large-text.json'), JSON.stringify(rows, null, 1));
  writeFileSync(join(out, 'targets-390.json'), JSON.stringify(sizes, null, 1));
  writeFileSync(join(out, 'focus-rings.json'), JSON.stringify(ringsEn, null, 1));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
