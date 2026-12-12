import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';

const require = createRequire(`${process.env.REPO}/package.json`);
const { chromium } = require('playwright');

const base = process.env.WEB;
const names = (process.env.NAMES ?? 'Demo guest|Nguyễn Thị Minh Khai').split('|');
const widths = [1200, 1440];

function measure() {
  const banner = document.querySelector('header');
  const row = banner.firstElementChild;
  const items = [...banner.querySelectorAll('a, button, span')].filter(
    (el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).position !== 'absolute' || el.matches('a, button'),
  );
  const leaves = [...banner.querySelectorAll('a, button, [data-testid="current-user"]')];
  const badge = [...banner.querySelectorAll('span')].find((el) => el.className.includes('pointer-events-none'));
  const controls = badge ? [...leaves, badge] : leaves;
  const boxes = controls.map((el) => ({ name: el.textContent.trim().slice(0, 24), box: el.getBoundingClientRect() }));
  const centers = boxes.map(({ box }) => box.top + box.height / 2);
  const rows = Math.round((Math.max(...centers) - Math.min(...centers)) / 10) <= 2 ? 1 : 'more';
  const overlaps = boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter(
        (b) =>
          !controls[i].contains(controls[boxes.indexOf(b)]) &&
          Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 &&
          Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1,
      )
      .map((b) => `${a.name} / ${b.name}`),
  );
  const user = banner.querySelector('[data-testid="current-user"]');
  const truncated = user ? user.scrollWidth > user.clientWidth : null;
  const nameWidth = user ? user.getBoundingClientRect().width : null;
  const style = getComputedStyle(row);
  const inner = row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const kids = [...row.children];
  const gap = parseFloat(style.columnGap);
  const saved = kids.map((k) => k.style.cssText);
  const savedUser = user?.style.cssText;
  row.style.flexWrap = 'nowrap';
  kids.forEach((k) => (k.style.flex = 'none'));
  if (user) {
    user.style.maxWidth = 'none';
    user.style.flex = 'none';
  }
  const used = kids.reduce((sum, k) => sum + k.getBoundingClientRect().width, 0) + gap * (kids.length - 1);
  const fullName = user ? user.getBoundingClientRect().width : null;
  kids.forEach((k, i) => (k.style.cssText = saved[i]));
  if (user) user.style.cssText = savedUser;
  return {
    rows,
    overlaps,
    truncated,
    nameShownPx: nameWidth && Math.round(nameWidth),
    nameFullPx: fullName && Math.round(fullName),
    slackPx: Math.round(inner - used),
    rootPx: parseFloat(getComputedStyle(document.documentElement).fontSize),
    scrollsSideways: document.documentElement.scrollWidth > window.innerWidth,
  };
}

const browser = await chromium.launch();
const out = [];
for (const name of names) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + '/login');
  await page.getByLabel('Email').fill('customer@dev.poke');
  await page.getByLabel('Password').fill(process.env.DEV_PASSWORD);
  await page.locator('main').getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByTestId('current-user').waitFor();
  for (const lang of ['en', 'vi']) {
    if (lang === 'vi') await page.getByRole('banner').getByRole('button', { name: 'vi', exact: true }).click();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(150);
      out.push({ name, lang, width, ...(await page.evaluate(measure)) });
    }
  }
  await context.close();
}
await browser.close();
for (const row of out) console.log(JSON.stringify(row));
