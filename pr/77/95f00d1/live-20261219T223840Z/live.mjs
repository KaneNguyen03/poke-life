import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const [repo, api, origin, idsFile] = process.argv.slice(2);
const require = createRequire(`${repo}/apps/api/package.json`);
const { io } = require('socket.io-client');
const base = `${api}/api/v1`;
const cookies = new Map();
const take = (response) => {
  for (const line of response.headers.getSetCookie()) {
    const [pair = ''] = line.split(';');
    const i = pair.indexOf('=');
    cookies.set(pair.slice(0, i), pair.slice(i + 1));
  }
};
const jar = () => [...cookies].map(([name, value]) => `${name}=${value}`).join('; ');
const log = (label, value) => console.log(`${label}: ${JSON.stringify(value)}`);
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error(`nothing within ${ms} ms`)), ms));

const created = await fetch(`${base}/demo/sandboxes`, { method: 'POST' });
take(created);
const session = await created.json();
log('POST /demo/sandboxes', { status: created.status, role: session.user.role, sandboxId: session.sandbox.id });

const opened = await fetch(`${base}/demo/sandboxes/current/admin-session`, {
  method: 'POST',
  headers: { authorization: `Bearer ${session.accessToken}` },
});
take(opened);
log('POST /demo/sandboxes/current/admin-session', { status: opened.status });

const refreshed = await fetch(`${base}/auth/refresh`, {
  method: 'POST',
  headers: { 'x-poke-slot': 'admin', 'x-requested-with': 'poke-web', origin, cookie: jar() },
});
const admin = await refreshed.json();
log('POST /auth/refresh (admin slot)', { status: refreshed.status, role: admin.user.role, sandboxId: admin.user.sandboxId ?? null });

const connect = (name, token) =>
  new Promise((resolve, reject) => {
    const socket = io(`${api}/rt`, {
      path: '/api/v1/socket.io',
      transports: ['websocket'],
      reconnection: false,
      auth: { token },
      extraHeaders: { origin },
    });
    socket.once('connect', () => {
      log(`${name} socket`, 'connected');
      resolve(socket);
    });
    socket.once('connect_error', reject);
  });
const next = (socket) =>
  new Promise((resolve) => {
    socket.once('chat.message', (message) => resolve({ message, at: performance.now() }));
  });

const customer = await connect('customer', session.accessToken);
const staff = await connect('admin', admin.accessToken);

const toAdmin = next(staff);
const sentAt = performance.now();
const ack = await customer.timeout(5_000).emitWithAck('chat.send', { body: 'Is the salmon fresh today?' });
log('customer chat.send ack', ack);
const atAdmin = await Promise.race([toAdmin, timeout(5_000)]);
log('admin client received', {
  body: atAdmin.message.body,
  fromStaff: atAdmin.message.fromStaff,
  ms: Math.round(atAdmin.at - sentAt),
});

const listed = await fetch(`${base}/admin/chat/threads`, {
  headers: { authorization: `Bearer ${admin.accessToken}` },
});
log('GET /admin/chat/threads (admin)', { status: listed.status, body: await listed.json() });

const toCustomer = next(customer);
const repliedAt = performance.now();
const reply = await staff.timeout(5_000).emitWithAck('chat.send', {
  threadId: ack.message.threadId,
  body: 'Yes, it came in this morning.',
});
log('admin chat.send ack', reply);
const atCustomer = await Promise.race([toCustomer, timeout(5_000)]);
log('customer client received', {
  body: atCustomer.message.body,
  fromStaff: atCustomer.message.fromStaff,
  ms: Math.round(atCustomer.at - repliedAt),
});

customer.disconnect();
staff.disconnect();
writeFileSync(idsFile, JSON.stringify({ sandboxId: session.sandbox.id, threadId: ack.message.threadId }));
