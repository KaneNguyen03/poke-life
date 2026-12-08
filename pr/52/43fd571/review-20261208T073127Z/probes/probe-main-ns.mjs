import { API, WEB, connect, handshake, log, sleep } from './lib.mjs';

const url = process.argv[2] === 'web' ? WEB : API;
const sockets = [];
for (let i = 0; i < 20; i += 1) {
  const s = connect(undefined, { url, ns: '', headers: { origin: 'https://evil.example' } });
  sockets.push(s);
}
const results = await Promise.all(sockets.map((s) => handshake(s)));
log(`via ${url === API ? 'API' : 'web proxy'}: 20 anonymous sockets on "/" with Origin https://evil.example:`, results.reduce((a, r) => ({ ...a, [r]: (a[r] ?? 0) + 1 }), {}));
const t0 = Date.now();
let closedAt = null;
sockets[0].on('disconnect', (reason) => { closedAt = `${Math.round((Date.now() - t0) / 1000)} s (${reason})`; });
await sleep(Number(process.argv[3] ?? 70) * 1000);
log(`after ${Math.round((Date.now() - t0) / 1000)} s: connected ${sockets.filter((s) => s.connected).length}/20; first socket closed: ${closedAt ?? 'no'}`);
const rt = connect(undefined, { url, ns: '/rt', headers: { origin: 'https://evil.example' } });
log('same client then asks for /rt without a token:', await handshake(rt));
for (const s of [...sockets, rt]) s.disconnect();
process.exit(0);
