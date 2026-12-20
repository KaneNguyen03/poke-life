const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's1-plan-and-isolation.txt';
const QUESTION = 'Is the salmon fresh today?';
const REPLY = 'Yes, caught this morning.';

const WATCH = `
  window.__seen = [];
  new MutationObserver(() => {
    const text = document.documentElement ? document.documentElement.textContent : '';
    for (const marker of ['SECRET-A', 'SECRET-B'])
      if (text.includes(marker) && !window.__seen.includes(marker)) window.__seen.push(marker);
  }).observe(document, { subtree: true, childList: true, characterData: true });
`;

async function sideBySide(browser, left, right, name) {
  const a = (await left.screenshot()).toString('base64');
  const b = (await right.screenshot()).toString('base64');
  const sheet = await browser.newPage({ viewport: { width: 1290, height: 800 } });
  await sheet.setContent(
    `<body style="margin:0;display:flex;gap:10px;background:#888"><img src="data:image/png;base64,${a}"><img src="data:image/png;base64,${b}"></body>`,
  );
  await sheet.screenshot({ path: `${L.CAPTURES}/${name}.png` });
  await sheet.close();
}

async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const half = { viewport: { width: 640, height: 800 } };

  const ctxA = await L.newContext(browser, half);
  await ctxA.addInitScript(WATCH);
  const page = await ctxA.newPage();
  const framesA = L.recordFrames(page, 'customerA');
  await L.startDemo(page);
  const { adminPage, accessToken: adminTokenA } = await L.openAdminView(ctxA, page);
  const framesAdminA = L.recordFrames(adminPage, 'adminA');
  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await expect(adminPage.getByText('No conversations yet.')).toBeVisible();
  log(F, 'plan: demo A started, admin view open on the Support inbox');

  const launcher = page.getByRole('button', { name: 'Chat with us' });
  await launcher.click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  await drawer.getByLabel('Your message').fill(QUESTION);
  let started = Date.now();
  await drawer.getByRole('button', { name: 'Send' }).click();
  const thread = adminPage.getByRole('button', { name: /^Demo guest/ });
  await expect(thread).toContainText('Unread', { timeout: 5_000 });
  results.questionInInboxMs = Date.now() - started;
  log(F, `plan: question in the admin inbox, marked Unread, after ${results.questionInInboxMs} ms (limit 2000)`);
  await sideBySide(browser, page, adminPage, '01-plan-question-unread');

  await thread.click();
  await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText(QUESTION);
  results.unreadClearedOnOpen = !(await thread.innerText()).includes('Unread');
  await adminPage.getByLabel('Your message').fill(REPLY);
  started = Date.now();
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText(REPLY, { timeout: 5_000 });
  results.replyInDrawerMs = Date.now() - started;
  log(F, `plan: reply in the drawer after ${results.replyInDrawerMs} ms (limit 2000); Unread cleared on open: ${results.unreadClearedOnOpen}`);
  await sideBySide(browser, page, adminPage, '02-plan-reply-in-drawer');

  await Promise.all([page.reload(), adminPage.reload()]);
  await page.getByRole('button', { name: 'Chat with us' }).click();
  await expect(page.getByRole('list', { name: 'Messages' })).toContainText(REPLY);
  const drawerText = await page.getByRole('list', { name: 'Messages' }).innerText();
  await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
  await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText(REPLY);
  const inboxText = await adminPage.getByRole('list', { name: 'Messages' }).innerText();
  const inOrder = (text) => text.indexOf(QUESTION) >= 0 && text.indexOf(QUESTION) < text.indexOf(REPLY);
  results.afterReload = { drawer: inOrder(drawerText), inbox: inOrder(inboxText) };
  log(F, `plan: after both reloads, both messages in order: drawer ${results.afterReload.drawer}, inbox ${results.afterReload.inbox}`);
  await sideBySide(browser, page, adminPage, '03-plan-after-reload');

  const threadA = (await L.apiGet(adminPage, adminTokenA, '/api/v1/admin/chat/threads')).body[0].id;

  const page2 = await ctxA.newPage();
  await page2.goto('/');
  await page2.getByRole('button', { name: 'Chat with us' }).click();
  await expect(page2.getByRole('list', { name: 'Messages' })).toContainText(REPLY);
  await page.getByRole('dialog', { name: 'Support chat' }).getByLabel('Your message').fill('Sent from the first tab');
  started = Date.now();
  await page.getByRole('dialog', { name: 'Support chat' }).getByRole('button', { name: 'Send' }).click();
  await expect(page2.getByRole('list', { name: 'Messages' })).toContainText('Sent from the first tab', { timeout: 5_000 });
  results.secondTabMs = Date.now() - started;
  log(F, `two tabs of one customer: message from tab 1 shown in tab 2 after ${results.secondTabMs} ms`);
  await page2.close();

  const ctxB = await L.newContext(browser, half);
  await ctxB.addInitScript(WATCH);
  const pageB = await ctxB.newPage();
  const framesB = L.recordFrames(pageB, 'customerB');
  await L.startDemo(pageB);
  const { adminPage: adminB, accessToken: adminTokenB } = await L.openAdminView(ctxB, pageB);
  const framesAdminB = L.recordFrames(adminB, 'adminB');
  await adminB.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();

  const ctxC = await L.newContext(browser, half);
  await ctxC.addInitScript(WATCH);
  const real = await ctxC.newPage();
  const framesReal = L.recordFrames(real, 'realAdmin');
  await real.goto('/admin/login');
  await real.getByLabel('Email').fill('admin@dev.poke');
  await real.getByLabel('Password').fill('poke-dev-password');
  await real.locator('main form button[type="submit"]').click();
  await real.waitForURL(/\/admin$/);
  await real.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await expect(real.getByRole('button', { name: /^Demo guest/ }).first()).toBeVisible();
  log(F, 'isolation: demo B and its admin, and the real admin, are open');

  await pageB.getByRole('button', { name: 'Chat with us' }).click();
  const drawerB = pageB.getByRole('dialog', { name: 'Support chat' });
  await expect(drawerB.getByText(/^No messages yet\./)).toBeVisible();
  results.drawerBEmptyAtStart = true;

  const drawerA = page.getByRole('dialog', { name: 'Support chat' });
  await drawerA.getByLabel('Your message').fill('SECRET-A question');
  await drawerA.getByRole('button', { name: 'Send' }).click();
  await drawerB.getByLabel('Your message').fill('SECRET-B question');
  await drawerB.getByRole('button', { name: 'Send' }).click();
  await expect(adminB.getByRole('button', { name: /^Demo guest/ })).toContainText('Unread', { timeout: 5_000 });
  await adminB.getByRole('button', { name: /^Demo guest/ }).click();
  await adminB.getByLabel('Your message').fill('SECRET-B reply');
  await adminB.getByRole('button', { name: 'Send' }).click();
  await adminPage.getByLabel('Your message').fill('SECRET-A reply');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(drawerB.getByRole('list', { name: 'Messages' })).toContainText('SECRET-B reply', { timeout: 5_000 });
  await expect(drawerA.getByRole('list', { name: 'Messages' })).toContainText('SECRET-A reply', { timeout: 5_000 });
  await L.sleep(3_000);

  const threadB = (await L.apiGet(adminB, adminTokenB, '/api/v1/admin/chat/threads')).body;
  results.adminBThreads = threadB.length;
  const adminAThreads = (await L.apiGet(adminPage, adminTokenA, '/api/v1/admin/chat/threads')).body;
  results.adminAThreads = adminAThreads.length;
  const has = (frames, needle) => frames.filter((f) => f.payload.includes(needle)).length;
  const idB = threadB[0].id;
  results.frames = {
    customerA: { own: has(framesA, threadA), otherBody: has(framesA, 'SECRET-B'), otherThread: has(framesA, idB) },
    adminA: { own: has(framesAdminA, threadA), otherBody: has(framesAdminA, 'SECRET-B'), otherThread: has(framesAdminA, idB) },
    customerB: { own: has(framesB, idB), otherBody: has(framesB, 'SECRET-A'), otherThread: has(framesB, threadA) },
    adminB: { own: has(framesAdminB, idB), otherBody: has(framesAdminB, 'SECRET-A'), otherThread: has(framesAdminB, threadA) },
    realAdmin: { a: has(framesReal, threadA), b: has(framesReal, idB) },
  };
  results.domSeen = {
    customerA: await page.evaluate(() => window.__seen),
    adminA: await adminPage.evaluate(() => window.__seen),
    customerB: await pageB.evaluate(() => window.__seen),
    adminB: await adminB.evaluate(() => window.__seen),
    realAdmin: await real.evaluate(() => window.__seen),
  };
  results.inboxRows = {
    adminA: await adminPage.locator('button[data-thread-id]').count(),
    adminB: await adminB.locator('button[data-thread-id]').count(),
    realAdmin: await real.locator('button[data-thread-id]').count(),
  };
  log(F, `isolation: chat frames ${JSON.stringify(results.frames)}`);
  log(F, `isolation: markers ever in each DOM ${JSON.stringify(results.domSeen)}`);
  log(F, `isolation: inbox rows ${JSON.stringify(results.inboxRows)}; API list sizes adminA ${results.adminAThreads}, adminB ${results.adminBThreads}`);
  await sideBySide(browser, pageB, adminB, '04-isolation-demo-b');
  await real.screenshot({ path: `${L.CAPTURES}/05-isolation-real-admin.png` });

  results.chatFrameSamples = framesB.filter((f) => f.payload.includes('chat.message')).map((f) => f.payload.replace(/"createdAt":"[^"]*"/, '"createdAt":"…"'));
  fs.writeFileSync(`${L.LOGS}/s1-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
