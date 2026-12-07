import { createRequire } from 'node:module';
import { WEB, log, placeOrder, http, adminOf, sleep, claimsOf } from './lib.mjs';

const require = createRequire('/tmp/tmp.C5lCrMve4m/clone/package.json');
export const { chromium } = require('@playwright/test');

let ipSeq = Math.floor(Math.random() * 150) + 50;
export const nextIp = () => `203.0.113.${ipSeq++ % 254}`;

export async function newContext(browser) {
  const ip = nextIp();
  const context = await browser.newContext({ baseURL: WEB, extraHTTPHeaders: { 'cf-connecting-ip': ip } });
  context.ip = ip;
  return context;
}

export async function startDemoIn(page) {
  await page.goto('/');
  const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const started = await answer;
  const body = await started.json();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  return { token: body.accessToken, userId: claimsOf(body.accessToken).sub };
}

export async function adminTokenFor(customerToken, ip) {
  return (await adminOf({ token: customerToken }, ip)).token;
}

/** CDP recording of every WebSocket of a page: creation, frames received and sent, close, with monotonic times. */
export async function cdpSockets(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  const sockets = new Map();
  const t0 = performance.now();
  const now = () => Math.round(performance.now() - t0);
  cdp.on('Network.webSocketCreated', ({ requestId, url }) => sockets.set(requestId, { url, created: now(), closed: null, received: [], sent: [] }));
  cdp.on('Network.webSocketFrameReceived', ({ requestId, response }) => sockets.get(requestId)?.received.push({ t: now(), d: response.payloadData }));
  cdp.on('Network.webSocketFrameSent', ({ requestId, response }) => sockets.get(requestId)?.sent.push({ t: now(), d: response.payloadData.replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jwt>') }));
  cdp.on('Network.webSocketClosed', ({ requestId }) => { const s = sockets.get(requestId); if (s) s.closed = now(); });
  const rt = () => [...sockets.values()].filter((s) => s.url.includes('/api/v1/socket.io/'));
  return { all: sockets, rt, now };
}

export function countRequests(page, match) {
  const seen = [];
  page.on('request', (r) => { if (match(r)) seen.push({ t: Date.now(), m: r.method(), u: new URL(r.url()).pathname }); });
  return seen;
}

export async function openOrder(page, id) {
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
}

export const orderStatus = (page) => page.getByTestId('order').getAttribute('data-status');

export { log, placeOrder, http, sleep, claimsOf };
