const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('<scratch>/clone/node_modules/@playwright/test');

const WEB = process.env.WEB;
if (!WEB) throw new Error('WEB not set');

function logger(out) {
  fs.mkdirSync(path.join(out, 'captures'), { recursive: true });
  const results = {};
  const log = (...parts) => {
    const line = parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ');
    const safe = line.split(WEB).join('<web>');
    console.log(safe);
    fs.appendFileSync(path.join(out, 'run.txt'), `${safe}\n`);
  };
  const save = () => {
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 1).split(WEB).join('<web>'));
  };
  return { log, results, save, cap: (name) => path.join(out, 'captures', `${name}.png`) };
}

const BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

async function startDemo(page) {
  await page.goto(`${WEB}/`);
  const answer = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const res = await answer;
  if (res.status() !== 201) throw new Error(`sandbox ${res.status()}`);
  return (await res.json()).accessToken;
}

async function openAdmin(page, context) {
  const token = new Promise((resolve) => {
    const take = (response) => {
      const req = response.request();
      if (
        req.method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/refresh' &&
        req.headers()['x-poke-slot'] === 'admin' &&
        response.ok()
      ) {
        context.off('response', take);
        response.json().then((b) => resolve(b.accessToken));
      }
    };
    context.on('response', take);
  });
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  await admin.waitForURL('**/admin');
  return { admin, adminToken: await token };
}

async function placeOrder(page, method = 'cash') {
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  for (const slug of BOWL) await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByLabel(method === 'cash' ? 'Cash on delivery' : 'Card (simulated)').check();
  const sent = page.waitForRequest(
    (r) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/orders',
  );
  const clickedAt = Date.now();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  const req = await sent;
  await page.waitForURL(/\/(order-placed|pay)\/[0-9a-f-]{36}$/);
  const id = /\/(?:order-placed|pay)\/([0-9a-f-]{36})$/.exec(page.url())[1];
  return { id, clickedAt, body: JSON.parse(req.postData() ?? '{}'), headers: req.headers() };
}

function socketJoined(page) {
  return new Promise((resolve) => {
    page.on('websocket', (socket) => {
      if (!socket.url().includes('/socket.io/')) return;
      socket.on('framereceived', (frame) => {
        if (String(frame.payload).startsWith('40/rt,')) resolve(socket);
      });
    });
  });
}

async function liveRegions(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const text = (n) =>
    n.role?.value === 'StaticText'
      ? (n.name?.value ?? '')
      : (n.childIds ?? []).map((id) => byId.get(id)).filter(Boolean).map(text).join('');
  return nodes
    .filter((n) => (n.properties ?? []).some((p) => p.name === 'live' && p.value.value !== 'off'))
    .map((n) => ({
      role: n.role?.value,
      name: n.name?.value ?? '',
      live: (n.properties ?? []).find((p) => p.name === 'live').value.value,
      atomic: (n.properties ?? []).find((p) => p.name === 'atomic')?.value.value ?? null,
      text: text(n),
    }))
    .filter((n) => n.role !== 'StaticText' && n.role !== 'generic' || n.text !== '' || n.live === 'polite');
}

async function solidActions(page) {
  return page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'var(--color-brand)';
    document.body.append(probe);
    const brand = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll('a, button, [role=button]')]
      .filter((el) => getComputedStyle(el).backgroundColor === brand)
      .filter((el) => el.checkVisibility())
      .map((el) => `${el.tagName.toLowerCase()} "${el.textContent.trim()}"${el.hasAttribute('aria-pressed') ? ' (aria-pressed: language)' : ''}`);
  });
}

async function h1s(page) {
  return page.evaluate(() => [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()));
}

async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

async function focused(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return 'body';
    const d = el.closest('dialog');
    const cs = getComputedStyle(el);
    return `${el.tagName.toLowerCase()}${el.name ? `[name=${el.name}]` : ''} "${(el.textContent || el.value || '').trim().slice(0, 30)}" inDialog=${Boolean(d)} outline=${cs.outlineStyle} ${cs.outlineWidth} offset ${cs.outlineOffset}`;
  });
}

module.exports = {
  chromium, WEB, logger, startDemo, openAdmin, placeOrder, socketJoined, liveRegions, solidActions,
  h1s, overflow, focused, BOWL,
};
