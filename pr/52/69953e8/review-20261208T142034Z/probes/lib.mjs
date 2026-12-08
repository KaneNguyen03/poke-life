import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

const CLONE = '/tmp/tmp.4Wio0y7Qbt/clone';
const require = createRequire(`${CLONE}/package.json`);
export const { io } = require('socket.io-client');

const env = (name) =>
  execFileSync(process.execPath, [`${CLONE}/scripts/dev-env.mjs`, '--get', name], { encoding: 'utf8' }).trim();
export const API_PORT = process.env.PROBE_API_PORT ?? env('PORT');
export const WEB_PORT = env('POKE_WEB_PORT');
export const API = `http://localhost:${API_PORT}`;
export const WEB = `http://localhost:${WEB_PORT}`;
export const ORIGIN = WEB;
export const PATH = '/api/v1/socket.io';

const REDACT = (s) =>
  String(s)
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jwt>')
    .replace(/(poke_rt_\w+=)[^;\s]+/g, '$1<cookie>');
export const log = (...args) => console.log(...args.map((a) => REDACT(typeof a === 'string' ? a : JSON.stringify(a))));

const base = { origin: ORIGIN, 'x-requested-with': 'poke-web', 'content-type': 'application/json' };

export async function http(method, path, { token, body, headers = {}, cookie } = {}) {
  const h = { ...base, ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  if (cookie) h.cookie = cookie;
  const res = await fetch(`${API}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  const setCookie = res.headers.getSetCookie?.() ?? [];
  return { status: res.status, body: json, setCookie };
}

const cookieOf = (setCookie) => setCookie.map((c) => c.split(';')[0]).join('; ');

export async function startDemo(ip) {
  const r = await http('POST', '/api/v1/demo/sandboxes', { headers: { 'cf-connecting-ip': ip } });
  if (r.status !== 201) throw new Error(`demo ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  return { token: r.body.accessToken, user: r.body.user ?? r.body, cookie: cookieOf(r.setCookie), body: r.body };
}

export async function adminOf(customer, ip) {
  const s = await http('POST', '/api/v1/demo/sandboxes/current/admin-session', { token: customer.token, headers: { 'cf-connecting-ip': ip } });
  if (s.status >= 300) throw new Error(`admin-session ${s.status}`);
  const cookie = cookieOf(s.setCookie);
  const r = await http('POST', '/api/v1/auth/refresh', { cookie, headers: { 'x-poke-slot': 'admin', 'cf-connecting-ip': ip } });
  if (r.status !== 200) throw new Error(`admin refresh ${r.status}`);
  return { token: r.body.accessToken, cookie: cookieOf(r.setCookie), body: r.body };
}

export async function login(slot, email, password, ip) {
  const r = await http('POST', '/api/v1/auth/login', { body: { email, password }, headers: { 'x-poke-slot': slot, 'cf-connecting-ip': ip } });
  if (r.status !== 200) throw new Error(`login ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  return { token: r.body.accessToken, cookie: cookieOf(r.setCookie), body: r.body };
}

export async function me(token) {
  return (await http('GET', '/api/v1/me', { token })).body;
}

let product;
export async function placeOrder(token, method = 'CASH_ON_DELIVERY', key = randomUUID()) {
  if (!product) {
    const list = (await http('GET', '/api/v1/products')).body;
    const items = Array.isArray(list) ? list : list.items;
    product = items.find((p) => p.kind === 'SIDE') ?? items[0];
  }
  const body = {
    paymentMethod: method,
    contactName: 'Probe Visitor',
    phone: '+84 900 000 000',
    address: '1 Test Street',
    lines: [{ kind: 'PRODUCT', productId: product.id, quantity: 1 }],
    expectedTotalVnd: 1,
  };
  let r = await http('POST', '/api/v1/orders', { token, body, headers: { 'idempotency-key': key } });
  if (r.status === 409 && r.body.code === 'CART_STALE') {
    body.expectedTotalVnd = r.body.totals?.totalVnd ?? r.body.totalVnd;
    r = await http('POST', '/api/v1/orders', { token, body, headers: { 'idempotency-key': key } });
  }
  if (r.status !== 201 && r.status !== 200) throw new Error(`place ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
  return { id: r.body.id, status: r.status, body, key };
}

export function connect(token, { headers = { origin: ORIGIN }, auth, query, url = API, transports = ['websocket'], ns = '/rt', path = PATH } = {}) {
  return io(`${url}${ns}`, {
    path,
    transports,
    reconnection: false,
    forceNew: true,
    auth: auth ?? (token === undefined ? {} : { token }),
    query,
    extraHeaders: headers,
  });
}

export function handshake(socket, ms = 5000) {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve('timeout'), ms);
    socket.once('connect', () => { clearTimeout(t); resolve('connected'); });
    socket.once('connect_error', (e) => { clearTimeout(t); resolve(`refused:${e.message}`); });
  });
}

export function record(socket) {
  const seen = [];
  socket.onAny((event, payload) => seen.push({ event, payload }));
  return seen;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function forge(claims, key) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}`;
  return `${body}.${createHmac('sha256', key).update(body).digest('base64url')}`;
}

export const claimsOf = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

export function psql(sql) {
  return execFileSync(`${CLONE}/scripts/docker.sh`, ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', env('POKE_DB_NAME'), '-At', '-c', sql], { cwd: CLONE, encoding: 'utf8' }).trim();
}
