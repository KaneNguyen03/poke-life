const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's6-a11y-layout.txt';

const ANNOUNCE = `
  window.__said = [];
  const seen = new WeakMap();
  const read = () => {
    for (const region of document.querySelectorAll('[role="status"], [aria-live]')) {
      const text = region.textContent || '';
      if (seen.get(region) !== text) {
        seen.set(region, text);
        if (text.includes('New message')) window.__said.push({ text, inDialog: !!region.closest('dialog'), at: Date.now() });
      }
    }
  };
  new MutationObserver(read).observe(document, { subtree: true, childList: true, characterData: true });
`;

async function targets(page, scope) {
  return page.evaluate((scope) => {
    const root = scope ? document.querySelector(scope) : document;
    return [...root.querySelectorAll('button, a[href], textarea, input, select')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && !el.closest('.sr-only');
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { name: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) };
      })
      .filter((t) => t.w < 44 || t.h < 44);
  }, scope);
}

async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const ctx = await L.newContext(browser, { viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(ANNOUNCE);
  const page = await ctx.newPage();
  await L.startDemo(page);
  const { adminPage } = await L.openAdminView(ctx, page);
  await adminPage.setViewportSize({ width: 390, height: 844 });

  results.drawerAbsent = {};
  for (const p of ['/admin', '/admin/chat', '/admin/orders', '/admin/catalog', '/admin/stats', '/admin/login']) {
    await adminPage.goto(p);
    await L.sleep(800);
    results.drawerAbsent[p] = await adminPage.getByRole('button', { name: /^Chat with us/ }).count();
  }
  log(F, `"Chat with us" buttons under /admin (customer slot signed in): ${JSON.stringify(results.drawerAbsent)}`);
  await adminPage.goto('/admin/chat');

  await page.goto('/');
  await page.keyboard.press('Tab');
  let tabs = 1;
  for (; tabs < 80; tabs += 1) {
    const name = await page.evaluate(() => document.activeElement?.textContent?.trim());
    if (name?.startsWith('Chat with us')) break;
    await page.keyboard.press('Tab');
  }
  results.keyboard = { tabsToLauncher: tabs };
  const ring = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`;
  });
  results.keyboard.launcherRing = ring;
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Support chat' });
  await expect(dialog).toBeVisible();
  results.keyboard.focusAfterOpen = await page.evaluate(() => {
    const el = document.activeElement;
    return { inDialog: !!el?.closest('dialog'), what: `${el?.tagName} ${el?.textContent?.trim().slice(0, 20)}` };
  });
  const outside = [];
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab');
    const where = await page.evaluate(() => {
      const el = document.activeElement;
      return el === document.body || el?.closest('dialog') ? null : el?.outerHTML.slice(0, 60);
    });
    if (where) outside.push(where);
  }
  results.keyboard.focusLeftDialog = outside;
  await dialog.getByLabel('Your message').focus();
  await page.keyboard.press('Tab');
  results.keyboard.sendRing = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return `${document.activeElement.textContent} ${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`;
  });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  results.keyboard.focusBack = await page.evaluate(() => document.activeElement?.textContent?.trim());
  log(F, `keyboard: ${JSON.stringify(results.keyboard)}`);

  await page.getByRole('button', { name: /^Chat with us/ }).click();
  await dialog.getByLabel('Your message').fill('A question for the announcer');
  await dialog.getByRole('button', { name: 'Send' }).click();
  await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
  await adminPage.getByLabel('Your message').fill('Reply heard while open');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(dialog.getByRole('list', { name: 'Messages' })).toContainText('Reply heard while open');
  await L.sleep(1000);
  results.targetsDrawer390 = await targets(page, 'dialog');
  await page.screenshot({ path: `${L.CAPTURES}/19-drawer-390.png` });
  await page.keyboard.press('Escape');
  await adminPage.getByLabel('Your message').fill('Reply heard while closed');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('button', { name: /^Chat with us/ })).toContainText('New reply', { timeout: 5_000 });
  await L.sleep(1000);
  await page.getByRole('button', { name: /^Chat with us/ }).click();
  await L.sleep(1000);
  results.announced = await page.evaluate(() => window.__said.map((s) => ({ text: s.text, inDialog: s.inDialog })));
  results.announcedInbox = await adminPage.evaluate(() => window.__said.map((s) => s.text));
  log(F, `announcements (customer page, in order): ${JSON.stringify(results.announced)}`);
  log(F, `announcements (inbox): ${JSON.stringify(results.announcedInbox)}`);
  await page.keyboard.press('Escape');

  results.targetsPage390 = await targets(page, null);
  results.targetsInbox390 = await targets(adminPage, 'main');
  await adminPage.screenshot({ path: `${L.CAPTURES}/20-inbox-390.png`, fullPage: true });
  log(F, `targets under 44x44 at 390: drawer ${JSON.stringify(results.targetsDrawer390)}; customer page ${JSON.stringify(results.targetsPage390)}; inbox ${JSON.stringify(results.targetsInbox390)}`);

  results.largeText = [];
  for (const locale of ['en', 'vi']) {
    for (const width of [320, 390]) {
      for (const percent of [100, 200]) {
        await page.setViewportSize({ width, height: 844 });
        await adminPage.setViewportSize({ width, height: 844 });
        for (const p of [page, adminPage]) {
          await p.evaluate(([pc]) => { document.documentElement.style.fontSize = `${pc}%`; }, [percent]);
        }
        if (locale === 'vi' && !(await page.evaluate(() => document.documentElement.lang === 'vi'))) {
          await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: 'VI' }).click();
          await adminPage.reload();
          await adminPage.evaluate(([pc]) => { document.documentElement.style.fontSize = `${pc}%`; }, [percent]);
        }
        const launcher = page.getByRole('button', { name: /^(Chat with us|Trò chuyện với chúng tôi)/ });
        const closed = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        await launcher.click();
        await L.sleep(300);
        const open = await page.evaluate(() => {
          const d = document.querySelector('dialog[open]');
          return { pageX: document.documentElement.scrollWidth - document.documentElement.clientWidth, dialogX: d ? d.scrollWidth - d.clientWidth : null };
        });
        await page.keyboard.press('Escape');
        const thread = adminPage.locator('button[data-thread-id]').first();
        if ((await thread.getAttribute('aria-current')) !== 'true') await thread.click();
        const inbox = await adminPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        results.largeText.push({ locale, width, percent, closed, ...open, inbox });
        if (width === 320 && percent === 200) {
          await launcher.click();
          await page.screenshot({ path: `${L.CAPTURES}/21-drawer-320-200-${locale}.png` });
          await page.keyboard.press('Escape');
          await adminPage.screenshot({ path: `${L.CAPTURES}/22-inbox-320-200-${locale}.png`, fullPage: true });
        }
      }
    }
  }
  for (const p of [page, adminPage]) await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
  log(F, `large text (px of sideways overflow): ${JSON.stringify(results.largeText)}`);
  await page.getByRole('group', { name: /Language|Ngôn ngữ/ }).getByRole('button', { name: 'EN' }).click();
  await adminPage.reload();

  const dark = await L.newContext(browser, { viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const dp = await dark.newPage();
  await L.startDemo(dp);
  const { adminPage: da } = await L.openAdminView(dark, dp);
  await da.setViewportSize({ width: 390, height: 844 });
  await da.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await dp.getByRole('button', { name: /^Chat with us/ }).click();
  const dd = dp.getByRole('dialog', { name: 'Support chat' });
  await dd.getByLabel('Your message').fill('Dark question');
  await dd.getByRole('button', { name: 'Send' }).click();
  await da.getByRole('button', { name: /^Demo guest/ }).click();
  await da.getByLabel('Your message').fill('Dark reply');
  await da.getByRole('button', { name: 'Send' }).click();
  await expect(dd.getByRole('list', { name: 'Messages' })).toContainText('Dark reply');
  results.dark = await dp.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const bubbles = [...d.querySelectorAll('ol[aria-label] li > div')].map((b) => getComputedStyle(b).backgroundColor);
    return { dialogBg: getComputedStyle(d).backgroundColor, dialogInk: getComputedStyle(d).color, bubbles };
  });
  await dp.screenshot({ path: `${L.CAPTURES}/23-drawer-dark.png` });
  await dp.keyboard.press('Escape');
  await da.getByLabel('Your message').fill('Dark unread');
  await da.getByRole('button', { name: 'Send' }).click();
  await expect(dp.getByRole('button', { name: /^Chat with us/ })).toContainText('New reply');
  await dp.getByRole('button', { name: /^Chat with us/ }).scrollIntoViewIfNeeded();
  results.dark.pill = await dp.evaluate(() => {
    const pill = [...document.querySelectorAll('button span')].find((s) => s.textContent === 'New reply');
    const s = getComputedStyle(pill);
    return `${s.color} on ${s.backgroundColor}`;
  });
  await dp.screenshot({ path: `${L.CAPTURES}/24-launcher-dark-new-reply.png` });
  await da.screenshot({ path: `${L.CAPTURES}/25-inbox-dark.png`, fullPage: true });
  log(F, `dark: ${JSON.stringify(results.dark)}`);

  results.launcher = [];
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const p of ['/', '/build', '/cart', '/orders']) {
      await page.goto(p);
      await expect(page.getByRole('button', { name: /^Chat with us/ })).toBeAttached();
      await L.sleep(500);
      const m = await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.startsWith('Chat with us'));
        const r = b.getBoundingClientRect();
        const footer = document.querySelector('footer').getBoundingClientRect();
        const inLandmark = !!b.closest('main, header, footer, nav, aside, [role="region"], [role="complementary"]');
        return { docHeight: document.documentElement.scrollHeight, top: Math.round(r.top + scrollY), viewport: innerHeight, belowFooter: r.top >= footer.bottom - 1, inLandmark };
      });
      m.screensDown = +(m.top / m.viewport).toFixed(2);
      if (p === '/build' && w === 390) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await L.sleep(300);
        m.coveredAtBottom = await page.evaluate(() => {
          const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.startsWith('Chat with us'));
          const r = b.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return hit === b || b.contains(hit) ? 'not covered' : `covered by ${hit?.tagName}.${String(hit?.className).slice(0, 40)}`;
        });
        await page.screenshot({ path: `${L.CAPTURES}/26-build-390-bottom.png` });
      }
      results.launcher.push({ w, p, ...m });
    }
  }
  log(F, `launcher place: ${JSON.stringify(results.launcher)}`);
  fs.writeFileSync(`${L.LOGS}/s6-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
