// Pool starvation and read load against the running built API (production pool: max 10, connect timeout 1 s).
// usage: node probe-pool.mjs <label>   (env: QA_API, QA_DB set by the caller)
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const label = process.argv[2] ?? 'run';
const clone = '/tmp/tmp.Lr3KYqM6On/clone';
const B = `http://localhost:${process.env.QA_API}/api/v1`;
const db = process.env.QA_DB;
const psqlArgs = (sql) => ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', db, '-At', '-c', sql];
const psql = (sql) => execFileSync(`${clone}/scripts/docker.sh`, psqlArgs(sql), { cwd: clone, encoding: 'utf8' }).trim();
const pw = readFileSync(`${clone}/.env.example`, 'utf8').match(/^DEV_ACCOUNT_PASSWORD=(.*)$/m)[1];

async function call(method, path, token, body, headers = {}) {
  const t0 = performance.now();
  const r = await fetch(B + path, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await r.text();
  let code = '';
  try { code = JSON.parse(text).code ?? ''; } catch {}
  return { status: r.status, code, ms: Math.round(performance.now() - t0), body: text };
}
const sandbox = async () => JSON.parse((await call('POST', '/demo/sandboxes')).body).accessToken;
const admin = JSON.parse((await call('POST', '/auth/login', null, { email: 'admin@dev.poke', password: pw }, { 'x-poke-slot': 'admin' })).body).accessToken;
const soup = JSON.parse((await call('GET', '/products/miso-soup')).body).id;
const place = async (token, method) =>
  JSON.parse((await call('POST', '/orders', token, { paymentMethod: method, contactName: 'Fictional Customer', phone: '0900 000 000', address: '1 Fictional Street, District 1', lines: [{ kind: 'PRODUCT', productId: soup, quantity: 1 }], expectedTotalVnd: 40000 }, { 'idempotency-key': randomUUID() })).body).id;

const result = { label };
const summarize = (rows) => {
  const by = {};
  for (const r of rows) {
    const k = `${r.kind} -> ${r.status}${r.code ? ' ' + r.code : ''}`;
    by[k] ??= { n: 0, ms: [] };
    by[k].n += 1;
    by[k].ms.push(r.ms);
  }
  return Object.fromEntries(Object.entries(by).sort().map(([k, v]) => [k, `${v.n} x, ${Math.min(...v.ms)}-${Math.max(...v.ms)} ms`]));
};

// 1. Starvation: a table lock on payments pins every connection that reads a payment.
const owner = await sandbox();
const ids = [];
for (let i = 0; i < 8; i++) ids.push(await place(owner, 'CASH_ON_DELIVERY'));
const cards = [];
for (let i = 0; i < 3; i++) cards.push(await place(owner, 'SIMULATED_CARD'));
const holder = spawn(`${clone}/scripts/docker.sh`, psqlArgs("BEGIN; LOCK TABLE payments IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(4); COMMIT;"), { cwd: clone, stdio: 'ignore' });
const holderDone = new Promise((r) => holder.on('exit', r));
for (let i = 0; i < 40; i++) {
  if (psql("SELECT count(*) FROM pg_locks l JOIN pg_class c ON c.oid = l.relation WHERE c.relname = 'payments' AND l.mode = 'AccessExclusiveLock' AND l.granted") === '1') break;
  await new Promise((r) => setTimeout(r, 100));
}
const jobs = [];
for (let i = 0; i < 12; i++) jobs.push(['GET one', () => call('GET', `/orders/${ids[i % ids.length]}`, owner)]);
for (let i = 0; i < 4; i++) jobs.push(['GET list', () => call('GET', '/orders', owner)]);
for (let i = 0; i < 4; i++) jobs.push(['admin transition', () => call('POST', `/admin/orders/${ids[i]}/transition`, admin, { to: 'PREPARING' })]);
for (let i = 0; i < 3; i++) jobs.push(['simulate', () => call('POST', `/payments/${cards[i]}/simulate`, owner, { outcome: 'succeed' })]);
for (let i = 0; i < 3; i++) jobs.push(['GET product (plain read)', () => call('GET', '/products/miso-soup')]);
jobs.push(['readyz', () => call('GET', '/readyz')]);
const t0 = Date.now();
const rows = await Promise.all(jobs.map(async ([kind, f]) => ({ kind, ...(await f()) })));
result.starvation = { calls: rows.length, wallMs: Date.now() - t0, answers: summarize(rows) };
await holderDone;
result.starvationRowsAfter = psql(`SELECT o.status || '/' || p.status || ' v' || o.version || ' events=' || (SELECT count(*) FROM order_events e WHERE e.order_id = o.id), count(*) FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.id IN (${[...ids, ...cards].map((i) => `'${i}'`).join(',')}) GROUP BY 1 ORDER BY 1`).split('\n');
result.after = { readyz: (await call('GET', '/readyz')).status, getOne: (await call('GET', `/orders/${ids[0]}`, owner)).status };

// 2. Read load with no lock: 50 concurrent GET one and 50 concurrent GET list (50 orders each).
const reader = await sandbox();
const mine = [];
for (let i = 0; i < 50; i++) mine.push(await place(reader, 'CASH_ON_DELIVERY'));
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
for (const [kind, f] of [['GET one x50', (i) => call('GET', `/orders/${mine[i]}`, reader)], ['GET list (50 orders) x50', () => call('GET', '/orders', reader)]]) {
  const runs = [];
  for (let round = 0; round < 3; round++) {
    const t = Date.now();
    const rs = await Promise.all(Array.from({ length: 50 }, (_, i) => f(i)));
    runs.push({ wallMs: Date.now() - t, p50: pct(rs.map((r) => r.ms), 0.5), p95: pct(rs.map((r) => r.ms), 0.95), max: Math.max(...rs.map((r) => r.ms)), statuses: summarize(rs.map((r) => ({ ...r, kind }))) });
  }
  result[kind] = runs;
}
writeFileSync(`/tmp/tmp.Lr3KYqM6On/logs/probes/pool-${label}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 1));
