import { createRequire } from 'node:module';
import { API, WEB, ORIGIN, PATH, log, startDemo } from './lib.mjs';

const require = createRequire('/tmp/tmp.pPG2WtV1Mp/clone/package.json');
const WebSocket = require('ws');
const via = process.argv[2] === 'web' ? WEB : API;
const demo = await startDemo(`198.51.100.${Math.floor(Math.random() * 200) + 20}`);

function raw(name, connectPacket, origin = ORIGIN) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const frames = [];
    const ws = new WebSocket(`${via.replace('http', 'ws')}${PATH}/?EIO=4&transport=websocket`, { headers: origin ? { origin } : {} });
    let pings = 0;
    ws.on('message', (data) => {
      const d = String(data).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<jwt>');
      if (d === '2') { pings += 1; ws.send('3'); return; }
      frames.push(`${Math.round((Date.now() - t0) / 1000)}s ${d.slice(0, 60)}`);
      if (d.startsWith('0{') && connectPacket) ws.send(connectPacket);
    });
    ws.on('close', (code) => resolve({ name, closedAfterS: Math.round((Date.now() - t0) / 1000), code, pingsAnswered: pings, frames }));
    ws.on('error', (e) => resolve({ name, error: e.message }));
    setTimeout(() => { ws.terminate(); resolve({ name, stillOpenAfterS: Math.round((Date.now() - t0) / 1000), pingsAnswered: pings, frames }); }, 120_000);
  });
}

const cases = await Promise.all([
  raw('engine only, never asks for a namespace', null),
  raw('asks for /, no token', '40'),
  raw('asks for /, valid token', `40${JSON.stringify({ token: demo.token })}`),
  raw('asks for /, other Origin', '40', 'https://evil.example'),
  raw('asks for /rt, no token', '40/rt,'),
  raw('asks for /rt, valid token, other Origin', `40/rt,${JSON.stringify({ token: demo.token })}`, 'https://evil.example'),
  raw('asks for /foo', '40/foo,'),
  raw('asks for /rt/', `40/rt/,${JSON.stringify({ token: demo.token })}`),
  raw('asks for /RT', `40/RT,${JSON.stringify({ token: demo.token })}`),
  raw('no Origin header, never asks for a namespace', null, null),
]);
log(`via ${via === API ? 'API' : 'web proxy'}`);
for (const c of cases) log(JSON.stringify(c));
process.exit(0);
