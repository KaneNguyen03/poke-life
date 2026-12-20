import { spawn, type ChildProcess } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { io } from 'socket.io-client';

const LOG = process.env.LIVE_LOG ?? '';
const API_PORT = process.env.LIVE_API_PORT ?? '';
const ROOT = resolve(__dirname, '../..');
const QUESTION = 'Is the salmon fresh today?';
const REPLY = 'Yes, caught this morning.';

const note = (step: string, line: string) => {
  appendFileSync(`${LOG}/${step}.txt`, `${line}\n`);
};

let api: ChildProcess | null = null;
async function startApi() {
  api = spawn('npm', ['run', 'start', '-w', '@poke-life/api'], {
    cwd: ROOT,
    detached: true,
    stdio: 'ignore',
  });
  await expect
    .poll(
      () =>
        fetch(`http://<host>:${API_PORT}/api/v1/readyz`).then(
          (response) => response.status,
          () => 0,
        ),
      { timeout: 60_000, intervals: [250] },
    )
    .toBe(200);
}
function stopApi() {
  if (api?.pid) process.kill(-api.pid, 'SIGTERM');
  api = null;
}

async function startDemo(page: Page) {
  const answer = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const started = await answer;
  return ((await started.json()) as { accessToken: string }).accessToken;
}

async function openAdmin(page: Page) {
  const opened = page.context().waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  await admin.waitForURL('**/admin');
  await expect(admin.getByTestId('current-user')).toContainText('Demo admin');
  await admin.getByRole('link', { name: 'Support inbox' }).click();
  return admin;
}

const messages = (page: Page) => page.getByRole('list', { name: 'Messages' });

const watchCopies = (page: Page, body: string) =>
  page.evaluate((text) => {
    const seen = window as unknown as { maxCopies: number };
    seen.maxCopies = 0;
    new MutationObserver(() => {
      const copies = [...document.querySelectorAll('ol li div > p:first-child')].filter(
        (each) => each.textContent === text,
      ).length;
      seen.maxCopies = Math.max(seen.maxCopies, copies);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }, body);
const maxCopies = (page: Page) =>
  page.evaluate(() => (window as unknown as { maxCopies: number }).maxCopies);

const threadOf = async (token: string) => {
  const response = await fetch(`http://<host>:${API_PORT}/api/v1/chat/thread`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return ((await response.json()) as { id: string }).id;
};
const storedBodies = async (token: string) => {
  const response = await fetch(`http://<host>:${API_PORT}/api/v1/chat/thread/messages`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return ((await response.json()) as { body: string }[]).map((each) => each.body);
};

test.afterAll(() => {
  stopApi();
});

test('live scenario of plan PR 18', async ({ browser }) => {
  test.setTimeout(300_000);
  await startApi();
  note('02-start', 'API ready (readyz 200); web preview ready');

  const context = await browser.newContext({ viewport: { width: 720, height: 800 } });
  const customer = await context.newPage();
  await customer.goto('/');
  const customerToken = await startDemo(customer);
  const admin = await openAdmin(customer);
  await expect(admin.getByText('No conversations yet.')).toBeVisible();
  await customer.screenshot({ path: `${LOG}/03-customer-before.png` });
  await admin.screenshot({ path: `${LOG}/03-admin-before.png` });
  note('03-tabs', 'demo started; admin view open on /admin/chat: "No conversations yet."');

  await customer.getByRole('button', { name: 'Chat with us' }).click();
  await customer.getByLabel('Your message').fill(QUESTION);
  await watchCopies(customer, QUESTION);
  const sentAt = Date.now();
  await customer.getByRole('button', { name: 'Send' }).click();
  const thread = admin.getByRole('button', { name: /^Demo guest/ });
  await expect(thread).toContainText('Unread', { timeout: 5_000 });
  const inboxMs = Date.now() - sentAt;
  await expect(messages(customer)).toContainText(QUESTION);
  await customer.waitForTimeout(500);
  note('04-question', `copies of the question drawn in the drawer at any moment of the send (S1): at most ${String(await maxCopies(customer))}`);
  note('04-question', `sent "${QUESTION}"; admin inbox lists "${(await thread.innerText()).replace(/\s+/g, ' ')}" after ${String(inboxMs)} ms`);
  await admin.screenshot({ path: `${LOG}/04-admin-unread.png` });

  await thread.click();
  await expect(thread).not.toContainText('Unread');
  await expect(messages(admin)).toContainText(QUESTION);
  await admin.getByLabel('Your message').fill(REPLY);
  await watchCopies(admin, REPLY);
  const repliedAt = Date.now();
  await admin.getByRole('button', { name: 'Send' }).click();
  await expect(messages(customer)).toContainText(REPLY, { timeout: 5_000 });
  const drawerMs = Date.now() - repliedAt;
  await admin.waitForTimeout(500);
  note('05-reply', `copies of the reply drawn in the inbox at any moment of the send (S1): at most ${String(await maxCopies(admin))}`);
  note('05-reply', `opened the thread: unread marker gone; replied "${REPLY}"; drawer shows it after ${String(drawerMs)} ms`);
  await customer.screenshot({ path: `${LOG}/05-customer-reply.png` });

  await Promise.all([customer.reload(), admin.reload()]);
  await customer.getByRole('button', { name: 'Chat with us' }).click();
  await admin.getByRole('button', { name: /^Demo guest/ }).click();
  for (const each of [customer, admin]) {
    await expect(messages(each)).toContainText(QUESTION);
    await expect(messages(each)).toContainText(REPLY);
  }
  const drawerAfter = (await messages(customer).innerText()).replace(/\s+/g, ' ');
  const inboxAfter = (await messages(admin).innerText()).replace(/\s+/g, ' ');
  note('06-reload', `after both reloads, drawer: ${drawerAfter}`);
  note('06-reload', `after both reloads, inbox: ${inboxAfter}`);
  await customer.screenshot({ path: `${LOG}/06-customer-reloaded.png` });
  await admin.screenshot({ path: `${LOG}/06-admin-reloaded.png` });

  await customer.waitForTimeout(Math.max(0, 11_000 - (Date.now() - sentAt)));
  for (let n = 1; n <= 6; n += 1) {
    await customer.getByLabel('Your message').fill(`Quick message ${String(n)}`);
    await customer.getByRole('button', { name: 'Send' }).click();
  }
  const refused = customer.locator('li[data-state="failed"]');
  await expect(refused).toHaveCount(1);
  note('07-refused', `sent 6 messages in a row; ${String(await customer.locator('li[data-state="failed"]').count())} refused`);
  note('07-refused', `refused item: ${(await refused.innerText()).replace(/\s+/g, ' ')}`);
  await customer.screenshot({ path: `${LOG}/07-customer-refused.png` });

  stopApi();
  await expect(customer.getByText('This chat may be out of date.', { exact: false })).toBeVisible({ timeout: 15_000 });
  await expect(admin.getByText('This chat may be out of date.', { exact: false })).toBeVisible({ timeout: 15_000 });
  note('08-drop', 'API stopped: drawer and inbox both show "This chat may be out of date. It reconnects and updates by itself."');
  await customer.screenshot({ path: `${LOG}/08-customer-stale.png` });
  await admin.screenshot({ path: `${LOG}/08-admin-stale.png` });
  await customer.waitForTimeout(8_000);
  await startApi();
  const staleAtSend = [
    await customer.getByText('This chat may be out of date.', { exact: false }).isVisible(),
    await admin.getByText('This chat may be out of date.', { exact: false }).isVisible(),
  ];
  const side = io(`http://<host>:${API_PORT}/rt`, {
    path: '/api/v1/socket.io',
    transports: ['websocket'],
    auth: { token: customerToken },
    extraHeaders: { origin: process.env.LIVE_WEB_ORIGIN ?? '' },
  });
  const ack: unknown = await side.timeout(5_000).emitWithAck('chat.send', { body: 'Sent while the tabs were reconnecting' });
  side.disconnect();
  note('09-back', `API started again; a side socket of the customer sent one message, ack ok=${String((ack as { ok: boolean }).ok)}; out-of-date line still shown when it was sent (drawer, inbox): ${staleAtSend.join(', ')}`);
  await expect(customer.getByText('This chat may be out of date.', { exact: false })).toBeHidden({ timeout: 30_000 });
  await expect(admin.getByText('This chat may be out of date.', { exact: false })).toBeHidden({ timeout: 30_000 });
  await expect(messages(customer)).toContainText('Sent while the tabs were reconnecting');
  await expect(messages(admin)).toContainText('Sent while the tabs were reconnecting');
  note('09-back', 'drawer and inbox: out-of-date line gone, both show "Sent while the tabs were reconnecting"');
  await customer.screenshot({ path: `${LOG}/09-customer-caught-up.png` });
  await admin.screenshot({ path: `${LOG}/09-admin-caught-up.png` });

  const other = await browser.newContext({ viewport: { width: 720, height: 800 } });
  const second = await other.newPage();
  await second.goto('/');
  const secondToken = await startDemo(second);
  const secondAdmin = await openAdmin(second);
  await expect(secondAdmin.getByText('No conversations yet.')).toBeVisible();
  await second.getByRole('button', { name: 'Chat with us' }).click();
  await expect(second.getByText(/^No messages yet\./)).toBeVisible();
  const leaked = (await second.content()).includes(QUESTION) || (await secondAdmin.content()).includes(QUESTION);
  note('10-second', `second demo: drawer "No messages yet."; its admin inbox "No conversations yet."; first customer's question anywhere: ${String(leaked)}`);
  await second.screenshot({ path: `${LOG}/10-second-customer.png` });

  await second.getByLabel('Your message').fill('Second customer here');
  await second.getByRole('button', { name: 'Send' }).click();
  await expect(messages(second)).toContainText('Second customer here');
  const office = await browser.newContext({ viewport: { width: 720, height: 800 } });
  const realAdmin = await office.newPage();
  await realAdmin.goto('/admin/login');
  await realAdmin.getByLabel('Email').fill('admin@dev.poke');
  await realAdmin
    .getByLabel('Password')
    .fill(parseEnv(readFileSync(resolve(ROOT, '.env'), 'utf8')).DEV_ACCOUNT_PASSWORD ?? '');
  await realAdmin.locator('main form button[type="submit"]').click();
  await realAdmin.waitForURL(/\/admin$/);
  await realAdmin.getByRole('link', { name: 'Support inbox' }).click();
  const [firstThread, secondThread] = [await threadOf(customerToken), await threadOf(secondToken)];
  const field = realAdmin.getByLabel('Your message');
  await realAdmin.locator(`[data-thread-id="${firstThread}"]`).click();
  await field.fill('Draft typed for the first customer');
  await realAdmin.locator(`[data-thread-id="${secondThread}"]`).click();
  const fieldAfterSwitch = await field.inputValue();
  await realAdmin.screenshot({ path: `${LOG}/11-real-admin-second-thread.png` });
  await field.fill('Reply for the second customer');
  await realAdmin.getByRole('button', { name: 'Send' }).click();
  await expect(messages(second)).toContainText('Reply for the second customer');
  const firstStored = await storedBodies(customerToken);
  const secondStored = await storedBodies(secondToken);
  note('11-b1', `real admin: draft typed in the first customer's thread; after opening the second customer's thread the field holds ${JSON.stringify(fieldAfterSwitch)}`);
  note('11-b1', `Send there: second customer's thread holds the reply: ${String(secondStored.includes('Reply for the second customer'))}; first customer's thread holds the reply or the draft: ${String(firstStored.some((body) => body.includes('second customer') || body.includes('Draft')))}`);
  await office.close();
  await other.close();
  await context.close();
});
