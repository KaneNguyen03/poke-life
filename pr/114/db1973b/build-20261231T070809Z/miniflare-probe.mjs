import { createRequire } from 'node:module';
const root = process.argv[2];
const wr = createRequire(createRequire(root + '/package.json').resolve('wrangler/package.json'));
const mfPath = wr.resolve('miniflare');
const { Miniflare, convertV4MiniflareOptions } = wr('miniflare');
console.log('ws', createRequire(mfPath)('ws/package.json').version);
const mf = new Miniflare(convertV4MiniflareOptions({ cf: false, telemetry: { enabled: false }, workers: [{ name: 'echo', compatibilityDate: '2026-01-01', modules: true, script: `export default { fetch(r) {
  if (r.headers.get('Upgrade') !== 'websocket') return new Response('http ok');
  const [c, s] = Object.values(new WebSocketPair()); s.accept();
  s.addEventListener('message', e => s.send(typeof e.data === 'string' ? 'echo:' + e.data : e.data));
  return new Response(null, { status: 101, webSocket: c }); } }` }] }));
try {
  console.log(await (await mf.dispatchFetch('http://localhost/')).text());
  const res = await mf.dispatchFetch('http://localhost/', { headers: { Upgrade: 'websocket' } });
  const sock = res.webSocket, big = 'x'.repeat(200000), got = [];
  const done = new Promise((ok, no) => { setTimeout(() => no(new Error('timeout')), 20000).unref(); sock.addEventListener('message', e => { got.push(e.data); if (got.length === 2) ok(); }); });
  sock.accept(); sock.send('hi'); sock.send(big); await done;
  console.log('status', res.status, got[0], 'big ok', got[1] === 'echo:' + big); sock.close();
} finally { await mf.dispose(); }
