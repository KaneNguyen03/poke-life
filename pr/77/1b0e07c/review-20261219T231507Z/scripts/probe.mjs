import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('<scratch>/clone/apps/api/package.json');
const { io } = require('socket.io-client');

const [, , mode, api, origin, out] = process.argv;
const BASE = `${api}/api/v1`;
const SOCKET_PATH = '/api/v1/socket.io';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
const state = (() => {
  try {
    return JSON.parse(readFileSync(out, 'utf8'));
  } catch {
    return {};
  }
})();
const save = () => writeFileSync(out, JSON.stringify(state, null, 1));

async function http(method, path, { token, cookie, slot, body, csrf } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
  if (slot) headers['x-poke-slot'] = slot;
  if (csrf) {
    headers.origin = origin;
    headers['x-requested-with'] = 'poke-web';
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  const setCookie = res.headers.getSetCookie?.() ?? [];
  return { status: res.status, body: json, setCookie };
}

const cookieOf = (setCookie) => setCookie.map((c) => c.split(';')[0]).join('; ');

async function demo() {
  const created = await http('POST', '/demo/sandboxes');
  if (created.status !== 201) throw new Error(`demo ${created.status} ${JSON.stringify(created.body)}`);
  const customer = {
    token: created.body.accessToken,
    userId: created.body.user.id,
    sandboxId: created.body.sandbox.id,
    cookie: cookieOf(created.setCookie),
  };
  const admin = await adminOf(customer);
  return { customer, admin, sandboxId: customer.sandboxId, created: created.status };
}

async function adminOf(customer) {
  const issued = await http('POST', '/demo/sandboxes/current/admin-session', { token: customer.token });
  const refreshed = await http('POST', '/auth/refresh', {
    cookie: cookieOf(issued.setCookie),
    slot: 'admin',
    csrf: true,
  });
  return {
    issuedStatus: issued.status,
    refreshStatus: refreshed.status,
    token: refreshed.body.accessToken,
    userId: refreshed.body.user?.id,
    role: refreshed.body.user?.role,
    cookie: cookieOf(refreshed.setCookie),
  };
}

async function login(email, password, slot) {
  const r = await http('POST', '/auth/login', { slot, body: { email, password }, csrf: true });
  if (r.status !== 200) throw new Error(`login ${email} ${r.status} ${JSON.stringify(r.body)}`);
  return { token: r.body.accessToken, userId: r.body.user.id, cookie: cookieOf(r.setCookie) };
}

function socket(token, name, sink) {
  const s = io(`${api}/rt`, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    ...(token === undefined ? {} : { auth: { token } }),
    extraHeaders: { origin },
  });
  s.qaName = name;
  if (sink) s.on('chat.message', (m) => sink.push({ to: name, at: Date.now(), ...m }));
  s.on('exception', (e) => (s.qaExceptions ??= []).push(e));
  return new Promise((resolve) => {
    s.once('connect', () => resolve({ s, result: 'connected' }));
    s.once('connect_error', (e) => resolve({ s, result: `connect_error ${e.message}` }));
  });
}

const send = (s, payload, timeout = 5000) =>
  s
    .timeout(timeout)
    .emitWithAck('chat.send', payload)
    .then(
      (ack) => ack,
      (e) => ({ noAck: String(e.message ?? e) }),
    );

const brief = (ack) => (ack.ok ? `ok:${ack.message.threadId.slice(0, 8)}` : ack.code ?? JSON.stringify(ack));

async function live() {
  const L = await demo();
  log('POST /demo/sandboxes', { status: L.created, sandboxId: L.sandboxId });
  log('admin-session + refresh', { issued: L.admin.issuedStatus, refresh: L.admin.refreshStatus, role: L.admin.role });
  const seen = [];
  const cust = (await socket(L.customer.token, 'customer', seen)).s;
  const adm = (await socket(L.admin.token, 'admin', seen)).s;
  log('sockets', { customer: cust.connected, admin: adm.connected });
  const t0 = Date.now();
  const ack = await send(cust, { body: 'Is the salmon fresh today?' });
  log('customer chat.send ack', ack);
  for (let i = 0; i < 40 && !seen.some((m) => m.to === 'admin'); i++) await sleep(50);
  const got = seen.find((m) => m.to === 'admin');
  log('admin received', got ? { body: got.body, fromStaff: got.fromStaff, ms: got.at - t0 } : 'NOTHING within 2 s');
  const list = await http('GET', '/admin/chat/threads', { token: L.admin.token });
  log('GET /admin/chat/threads (admin)', { status: list.status, body: list.body });
  const t1 = Date.now();
  const reply = await send(adm, { threadId: ack.message.threadId, body: 'Yes, it came in this morning.' });
  log('admin chat.send ack', reply);
  for (let i = 0; i < 40 && !seen.some((m) => m.to === 'customer' && m.fromStaff); i++) await sleep(50);
  const back = seen.find((m) => m.to === 'customer' && m.fromStaff);
  log('customer received reply', back ? { body: back.body, fromStaff: back.fromStaff, ms: back.at - t1 } : 'NOTHING within 2 s');
  state.live = { sandboxId: L.sandboxId, threadId: ack.message.threadId };
  save();
  cust.disconnect();
  adm.disconnect();
}

async function setup() {
  const pass = readFileSync('<scratch>/probe/qa-pass', 'utf8').trim();
  const s1 = await demo();
  const s2 = await demo();
  const realAdmin = await login('qa.real.admin@example.test', pass, 'admin');
  const realCustomer = await login('qa.real.customer@example.test', pass, 'customer');
  state.actors = {
    A: s1.customer,
    B: s2.customer,
    R: realCustomer,
    adm1: s1.admin,
    adm2: s2.admin,
    real: realAdmin,
  };
  state.sandbox1 = s1.sandboxId;
  state.sandbox2 = s2.sandboxId;
  save();
  log('actors', Object.fromEntries(Object.entries(state.actors).map(([k, v]) => [k, v.userId])));
  log('sandboxes', { sandbox1: s1.sandboxId, sandbox2: s2.sandboxId });
}

async function race() {
  const { A, B, R } = state.actors;
  const sR = await Promise.all([socket(R.token, 'R1'), socket(R.token, 'R2')]);
  const acks = await Promise.all([
    send(sR[0].s, { body: 'race 1' }),
    send(sR[1].s, { body: 'race 2' }),
    send(sR[0].s, { body: 'race 3' }),
    send(sR[1].s, { body: 'race 4' }),
  ]);
  log('R: 4 concurrent chat.send on 2 sockets, no thread yet', acks.map(brief));
  const ids = new Set(acks.filter((a) => a.ok).map((a) => a.message.threadId));
  log('R: distinct threadIds', ids.size);
  const gets = await Promise.all(Array.from({ length: 10 }, () => http('GET', '/chat/thread', { token: B.token })));
  log('B: 10 concurrent GET /chat/thread, no thread yet', {
    statuses: [...new Set(gets.map((g) => g.status))],
    ids: new Set(gets.map((g) => g.body.id)).size,
  });
  const ga = await Promise.all([
    http('GET', '/chat/thread', { token: A.token }),
    socket(A.token, 'A1').then(({ s }) => send(s, { body: 'race A' }).then((a) => (s.disconnect(), a))),
  ]);
  log('A: GET /chat/thread and chat.send at once', { get: ga[0].status, getId: ga[0].body.id?.slice(0, 8), send: brief(ga[1]) });
  for (const x of sR) x.s.disconnect();
  state.threads = {
    tA: ga[0].body.id,
    tB: gets[0].body.id,
    tR: [...ids][0],
  };
  save();
  log('threads', state.threads);
}

async function matrix() {
  const { A, B, R, adm1, adm2, real } = state.actors;
  const { tA, tB, tR } = state.threads;
  const tX = '0193f000-0000-7000-8000-00000000a1a1';
  const seen = [];
  const listeners = {};
  for (const [name, actor] of Object.entries({ A, B, R, adm1, adm2, real }))
    listeners[name] = (await socket(actor.token, name, seen)).s;
  const anon = await socket(undefined, 'anon', seen);
  const garbage = await socket('not-a-token', 'garbage', seen);
  log('signed-out socket', anon.result, '| bad token socket', garbage.result);
  const aRevoked = (await socket(A.token, 'A-after-logout', seen)).s;
  const logout = await http('POST', '/auth/logout', { cookie: A.cookie, slot: 'customer', csrf: true });
  const refreshAfter = await http('POST', '/auth/refresh', { cookie: A.cookie, slot: 'customer', csrf: true });
  log('A logout', logout.status, '| A refresh after logout', refreshAfter.status, refreshAfter.body.code);
  const newSocketAfter = await socket(A.token, 'A-new-after-logout', seen);
  log('A new socket with the same access token after logout', newSocketAfter.result);
  newSocketAfter.s.disconnect();
  log('waiting 10.5 s so no sender has a hit in the window');
  await sleep(10_500);
  const targets = { none: undefined, tA, tB, tR, tX };
  const expected = {
    A: { none: 'tA', tA: 'tA', tB: 'NOT_FOUND', tR: 'NOT_FOUND', tX: 'NOT_FOUND' },
    B: { none: 'tB', tA: 'NOT_FOUND', tB: 'tB', tR: 'NOT_FOUND', tX: 'NOT_FOUND' },
    R: { none: 'tR', tA: 'NOT_FOUND', tB: 'NOT_FOUND', tR: 'tR', tX: 'NOT_FOUND' },
    adm1: { none: 'NOT_FOUND', tA: 'tA', tB: 'NOT_FOUND', tR: 'NOT_FOUND', tX: 'NOT_FOUND' },
    adm2: { none: 'NOT_FOUND', tA: 'NOT_FOUND', tB: 'tB', tR: 'NOT_FOUND', tX: 'NOT_FOUND' },
    real: { none: 'NOT_FOUND', tA: 'tA', tB: 'tB', tR: 'tR', tX: 'NOT_FOUND' },
  };
  const receivers = {
    tA: ['A', 'A-after-logout', 'adm1', 'real'],
    tB: ['B', 'adm2', 'real'],
    tR: ['R', 'real'],
  };
  const names = { [tA]: 'tA', [tB]: 'tB', [tR]: 'tR' };
  const rows = [];
  let fails = 0;
  for (const sender of Object.keys(expected)) {
    for (const [tname, threadId] of Object.entries(targets)) {
      const before = seen.length;
      const body = `m ${sender}->${tname} ${Date.now()}`;
      const payload = threadId === undefined ? { body } : { threadId, body };
      const ack = await send(listeners[sender], payload);
      await sleep(400);
      const got = ack.ok ? names[ack.message.threadId] : ack.code ?? JSON.stringify(ack);
      const recv = seen.slice(before).filter((m) => m.body === body).map((m) => m.to).sort();
      const wantRecv = ack.ok ? [...receivers[got]].sort() : [];
      const ok = got === expected[sender][tname] && JSON.stringify(recv) === JSON.stringify(wantRecv);
      if (!ok) fails++;
      rows.push({ sender, target: tname, ack: got, expect: expected[sender][tname], received: recv.join(' '), expectReceived: wantRecv.join(' '), result: ok ? 'pass' : 'FAIL' });
    }
  }
  console.table(rows);
  log('chat.send x receivers rows', rows.length, 'fails', fails);
  log('anon/garbage sockets received', seen.filter((m) => m.to === 'anon' || m.to === 'garbage').length);
  await sleep(10_500);
  const revokedSend = await send(aRevoked, { body: 'from A socket after logout' });
  log('A socket after logout chat.send', brief(revokedSend));
  const before = seen.length;
  const spoof1 = await send(listeners.A, { body: 'spoof A as B', senderId: B.userId, customerId: B.userId, sandboxId: state.sandbox2 });
  const spoof2 = await send(listeners.adm2, { threadId: tA, body: 'spoof adm2 as sandbox 1', sandboxId: state.sandbox1, senderId: adm1.userId });
  const spoof3 = await send(listeners.B, { threadId: tA, body: 'spoof B into A', customerId: A.userId, senderId: A.userId });
  await sleep(400);
  log('spoof acks', { AasB: brief(spoof1), adm2AsSandbox1: brief(spoof2), BintoA: brief(spoof3) });
  log('spoof receipts', seen.slice(before).map((m) => `${m.to}:${m.body}`));
  state.spoofIds = { AasB: spoof1.ok ? spoof1.message.id : null };
  save();
  for (const s of [...Object.values(listeners), aRevoked, anon.s, garbage.s]) s.disconnect();
}

async function httpMatrix() {
  const { A, B, R, adm1, adm2, real } = state.actors;
  const { tA, tB, tR } = state.threads;
  const tX = '0193f000-0000-7000-8000-00000000a1a1';
  const callers = { anon: undefined, A, B, R, adm1, adm2, real };
  const rows = [];
  const nm = (id) => ({ [tA]: 'tA', [tB]: 'tB', [tR]: 'tR' })[id] ?? `other:${String(id).slice(0, 8)}`;
  for (const [name, actor] of Object.entries(callers)) {
    const token = actor?.token;
    const t = await http('GET', '/chat/thread', { token });
    const m = await http('GET', '/chat/thread/messages', { token });
    const l = await http('GET', '/admin/chat/threads', { token });
    const ids = { tA, tB, tR, tX, bad: 'not-a-uuid' };
    const per = {};
    for (const [k, id] of Object.entries(ids)) {
      const r = await http('GET', `/admin/chat/threads/${id}/messages`, { token });
      per[k] = r.status === 200 ? `200(${r.body.length}${r.body.every((x) => x.threadId === id) ? '' : ' OTHER-THREAD'})` : `${r.status}${r.body?.code ? ' ' + r.body.code : ''}`;
    }
    rows.push({
      caller: name,
      thread: `${t.status} ${t.status === 200 ? nm(t.body.id) : t.body.code ?? ''}`,
      messages: `${m.status} ${m.status === 200 ? [...new Set(m.body.map((x) => nm(x.threadId)))].join('+') : m.body.code ?? ''}`,
      adminList: `${l.status} ${l.status === 200 ? l.body.map((x) => nm(x.id)).sort().join('+') : l.body.code ?? ''}`,
      ...Object.fromEntries(Object.entries(per).map(([k, v]) => [`msgs ${k}`, v])),
    });
  }
  console.table(rows);
  const q1 = await http('GET', `/admin/chat/threads?sandboxId=${state.sandbox1}`, { token: adm2.token });
  const q2 = await http('GET', `/chat/thread?customerId=${A.userId}`, { token: B.token });
  const q3 = await http('GET', `/chat/thread/messages?customerId=${A.userId}`, { token: B.token });
  log('spoofed query: adm2 ?sandboxId=sandbox1', q1.status, q1.body.code, '| B GET /chat/thread?customerId=A', q2.status, q2.body.id === tB ? "B's own" : q2.body.id, '| B messages?customerId=A', q3.status, q3.body.code);
}

async function rateLimit() {
  const { R } = state.actors;
  const s1 = (await socket(R.token, 'R1')).s;
  const s2 = (await socket(R.token, 'R2')).s;
  await sleep(10_500);
  const acks = [];
  for (const s of [s1, s2, s1, s2, s1]) acks.push(await send(s, { body: `rl ${acks.length + 1}` }));
  const first = Date.parse(acks[0].message.createdAt);
  const sixth = await send(s2, { body: 'rl 6' });
  log('5 across two sockets', acks.map(brief), '| 6th', brief(sixth));
  const wait = (ms) => sleep(Math.max(0, first + ms - Date.now()));
  await wait(9_900);
  const at9900 = await send(s1, { body: 'rl at +9.9 s' });
  await wait(10_100);
  const at10100 = await send(s2, { body: 'rl at +10.1 s' });
  log('first createdAt + 9,900 ms', brief(at9900), '| + 10,100 ms', brief(at10100));
  s1.disconnect();
  s2.disconnect();
}

async function bodies() {
  const { R } = state.actors;
  const s = (await socket(R.token, 'R')).s;
  await sleep(10_500);
  const smile = '\u{1F600}';
  const cases = {
    'astral x1000 (2000 UTF-16 units, 1000 chars)': smile.repeat(1000),
    'astral x1001 (2002 units, 1001 chars)': smile.repeat(1001),
    'astral x2000 (4000 units, 2000 chars, CHECK allows)': smile.repeat(2000),
    'e-acute x2000 (2000 units, 2000 chars, 4000 bytes)': 'é'.repeat(2000),
    'lone surrogate': 'a\uD800b',
  };
  const res = {};
  for (const [k, body] of Object.entries(cases)) {
    const ack = await send(s, { body });
    res[k] = ack.ok ? `ok id=${ack.message.id} bodyLength=${ack.message.body.length} sameBody=${ack.message.body === body}` : ack.code ?? ack;
  }
  log(res);
  log('exceptions', s.qaExceptions ?? []);
  s.disconnect();
}

async function storeFail() {
  const { R } = state.actors;
  const s = (await socket(R.token, 'R')).s;
  await sleep(10_500);
  const t0 = Date.now();
  const ack = await send(s, { body: process.argv[6] ?? 'QA-STORE-FAIL-7f3a' }, 8000);
  log('ack', ack, 'after ms', Date.now() - t0);
  await sleep(300);
  log('exception events', s.qaExceptions ?? []);
  log('still connected', s.connected);
  const after = await send(s, { body: 'after the failure' }, 8000);
  log('next send', brief(after));
  s.disconnect();
}

async function seedThread() {
  const { adm1, adm2, real } = state.actors;
  const tS = process.argv[6];
  const seen = [];
  const a1 = (await socket(adm1.token, 'adm1', seen)).s;
  const a2 = (await socket(adm2.token, 'adm2', seen)).s;
  const rl = (await socket(real.token, 'real', seen)).s;
  await sleep(10_500);
  const replies = {
    real: brief(await send(rl, { threadId: tS, body: 'real admin to seed thread' })),
    adm1: brief(await send(a1, { threadId: tS, body: 'adm1 to seed thread' })),
  };
  await sleep(500);
  log('seed thread sends', replies);
  log('seed thread receipts', seen.map((m) => `${m.to}:${m.body}`));
  const l1 = await http('GET', '/admin/chat/threads', { token: adm1.token });
  const l2 = await http('GET', '/admin/chat/threads', { token: adm2.token });
  log('adm1 list has seed', l1.body.some((x) => x.id === tS), '| adm2 list has seed', l2.body.some((x) => x.id === tS));
  for (const x of [a1, a2, rl]) x.disconnect();
}

async function acks() {
  const { B } = state.actors;
  const s = (await socket(B.token, 'B')).s;
  await sleep(10_500);
  const res = {
    'empty body': brief(await send(s, { body: '' })),
    'blank body': brief(await send(s, { body: '   ' })),
    'NUL body': brief(await send(s, { body: 'a\u0000b' })),
    '2,001 chars': brief(await send(s, { body: 'x'.repeat(2001) })),
    'not an object': brief(await send(s, 'hello')),
    'malformed threadId': brief(await send(s, { threadId: 'nope', body: 'hi' })),
    'unknown threadId': brief(await send(s, { threadId: '0193f000-0000-7000-8000-00000000a1a1', body: 'hi' })),
    "A's thread": brief(await send(s, { threadId: state.threads.tA, body: 'hi' })),
  };
  log(res);
  s.disconnect();
}

async function inbox() {
  const { real } = state.actors;
  const nm = (id) => ({ [state.threads.tA]: 'tA', [state.threads.tB]: 'tB', [state.threads.tR]: 'tR' })[id] ?? id.slice(0, 8);
  const page = async (q) => {
    const r = await http('GET', `/admin/chat/threads${q}`, { token: real.token });
    return { status: r.status, rows: r.status === 200 ? r.body : r.body.code };
  };
  const all = await page('');
  log('real admin inbox, all', all.rows.map((t) => `${nm(t.id)}@${t.lastMessageAt}`));
  const p1 = await page('?limit=2');
  log('page 1 (limit 2)', p1.rows.map((t) => nm(t.id)));
  const c = p1.rows[1];
  const rl = (await socket(real.token, 'real')).s;
  await sleep(10_500);
  log('message on the cursor thread between pages', brief(await send(rl, { threadId: c.id, body: 'between pages' })));
  rl.disconnect();
  const p2 = await page(`?limit=50&cursor=${encodeURIComponent(`${c.lastMessageAt}_${c.id}`)}`);
  const seen1 = p1.rows.map((t) => t.id);
  const expectRest = all.rows.map((t) => t.id).filter((id) => !seen1.includes(id));
  log('page 2 after the cursor', p2.rows.map((t) => nm(t.id)), '| repeats', p2.rows.filter((t) => seen1.includes(t.id)).length, '| skipped', expectRest.filter((id) => !p2.rows.some((t) => t.id === id)).map(nm));
  const now = new Date().toISOString();
  const bad = {
    'not-a-cursor': await page('?cursor=not-a-cursor'),
    'iso only': await page(`?cursor=${encodeURIComponent(now)}`),
    'iso_notuuid': await page(`?cursor=${encodeURIComponent(`${now}_123`)}`),
    'iso_uuid_extra': await page(`?cursor=${encodeURIComponent(`${now}_${c.id}_x`)}`),
    'offset time': await page(`?cursor=${encodeURIComponent(`2026-12-19T23:00:00+07:00_${c.id}`)}`),
    'old id cursor (uuid only)': await page(`?cursor=${c.id}`),
  };
  log('malformed cursors', Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, `${v.status} ${typeof v.rows === 'string' ? v.rows : ''}`])));
}

async function tie() {
  const { real } = state.actors;
  const [x, y] = process.argv.slice(6);
  const nm = (id) => (id === x ? 'X' : id === y ? 'Y' : id.slice(0, 8));
  const all = await http('GET', '/admin/chat/threads', { token: real.token });
  log('inbox with X and Y at one lastMessageAt', all.body.map((t) => `${nm(t.id)}@${t.lastMessageAt}`));
  const p1 = await http('GET', '/admin/chat/threads?limit=1', { token: real.token });
  const ids = [p1.body[0]];
  let cur = p1.body[0];
  for (let i = 0; i < all.body.length; i++) {
    const r = await http('GET', `/admin/chat/threads?limit=1&cursor=${encodeURIComponent(`${cur.lastMessageAt}_${cur.id}`)}`, { token: real.token });
    if (r.body.length === 0) break;
    cur = r.body[0];
    ids.push(cur);
  }
  log('paged one at a time', ids.map((t) => nm(t.id)), '| same as the full list', JSON.stringify(ids.map((t) => t.id)) === JSON.stringify(all.body.map((t) => t.id)));
}

async function order() {
  const { B } = state.actors;
  const s = (await socket(B.token, 'B')).s;
  await sleep(10_500);
  const bodies = ['o1', 'o2', 'o3', 'o4', 'o5'];
  const acks = await Promise.all(bodies.map((body) => send(s, { body })));
  log('5 sends at once', acks.map((a) => (a.ok ? `${a.message.body}@${a.message.createdAt} ${a.message.id}` : brief(a))));
  const list = await http('GET', '/chat/thread/messages?limit=5', { token: B.token });
  log('listed newest first', list.body.map((m) => `${m.body}@${m.createdAt}`));
  log('ids are v7', list.body.every((m) => m.id[14] === '7'), '| thread id v7', list.body[0].threadId[14] === '7');
  s.disconnect();
}

const modes = { live, setup, race, matrix, http: httpMatrix, rate: rateLimit, bodies, storefail: storeFail, seed: seedThread, acks, inbox, tie, order };
await modes[mode]();
process.exit(0);
