const { createRequire } = require('node:module');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = createRequire(join(process.env.REPO, 'package.json'))('playwright');

const out = process.env.OUT;
mkdirSync(out, { recursive: true });
const notes = [];
const SUGGEST = '**/api/v1/ai/bowl-suggestions';
const LIMITED = {
  type: 'https://poke-life.dev/problems/rate-limited',
  title: 'Too many requests',
  status: 429,
  code: 'RATE_LIMITED',
  detail: 'Too many requests. Try again in 40 s.',
  traceId: 'capture',
};

async function shoot(page, state, lang) {
  for (const width of [1440, 390])
    for (const scheme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.getByTestId('ai-suggest').evaluate((el) => {
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (window.innerWidth < 1024 ? 72 : 8));
      });
      await page.waitForTimeout(200);
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const file = `${state}-${lang}-${width}-${scheme}.png`;
      await page.screenshot({ path: join(out, file) });
      notes.push(`${file} sideways=${sideways}`);
    }
}

async function setLang(page, lang) {
  await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).locator(`button[lang="${lang}"]`).click();
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: `http://localhost:${process.env.WEB}`,
    extraHTTPHeaders: { 'cf-connecting-ip': process.env.IP },
  });
  const page = await context.newPage();
  await page.goto('/build');
  await page.getByTestId('ai-suggest').getByRole('link', { name: 'Sign in' }).waitFor();
  await shoot(page, 'signed-out', 'en');
  await setLang(page, 'vi');
  await shoot(page, 'signed-out', 'vi');
  await setLang(page, 'en');

  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  const panel = page.getByTestId('ai-suggest');
  const toggle = panel.locator('[data-action="toggle-suggest"]');
  const ask = panel.locator('[data-action="ask"]');
  await toggle.waitFor();
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    await shoot(page, 'closed', lang);
  }
  await toggle.click();
  await panel.getByLabel(/Calorie target|Mức calo/).focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');

  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    await ask.click();
    await panel.getByTestId('suggestion').nth(2).waitFor();
    await shoot(page, 'cards', lang);
  }

  const hold = Promise.withResolvers();
  await page.route(SUGGEST, async (route) => {
    await hold.promise;
    await route.fulfill({ status: 500, json: { code: 'INTERNAL' } });
  });
  await ask.click();
  await panel.locator('[data-answer="loading"]').waitFor();
  for (const lang of ['vi', 'en']) {
    await setLang(page, lang);
    await shoot(page, 'loading', lang);
  }
  hold.resolve();
  await panel.locator('[data-answer="failed"]').waitFor();
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    await shoot(page, 'error', lang);
  }
  await page.unroute(SUGGEST);

  await page.route(SUGGEST, (route) => route.fulfill({ json: { source: 'fallback', suggestions: [] } }));
  await ask.click();
  await panel.locator('[data-answer="answered"]').waitFor();
  for (const lang of ['vi', 'en']) {
    await setLang(page, lang);
    await shoot(page, 'empty', lang);
  }
  await page.unroute(SUGGEST);

  await page.route(SUGGEST, (route) => route.fulfill({ status: 429, contentType: 'application/problem+json', body: JSON.stringify(LIMITED) }));
  await ask.click();
  await panel.locator('[data-answer="limited"]').waitFor();
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    await shoot(page, 'limited', lang);
  }
  writeFileSync(join(out, 'notes.txt'), `${notes.join('\n')}\n`);
  await browser.close();
})().catch((error) => {
  console.error(error);
  writeFileSync(join(out, 'notes.txt'), `${notes.join('\n')}\nFAILED ${error.message}\n`);
  process.exit(1);
});
