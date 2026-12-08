import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { API, WEB, ORIGIN, PATH, claimsOf, connect, forge, handshake, http, log, me, startDemo, sleep } from './lib.mjs';

const via = process.argv[2] === 'web' ? WEB : API;
const SAVED = '/tmp/tmp.4Wio0y7Qbt/probes/.held-tokens.json';
const ip = `198.51.100.${Math.floor(Math.random() * 200) + 20}`;
const demo = await startDemo(ip);
const token = demo.token;
const results = [];
const tryIt = async (name, opts, tok = undefined) => {
  const s = connect(tok, { url: via, ...opts });
  const r = await handshake(s);
  s.disconnect();
  results.push([name, r]);
};

await tryIt('valid token, allowed Origin', {}, token);
await tryIt('no token', {});
await tryIt('empty token', { auth: { token: '' } });
await tryIt('token of wrong type', { auth: { token: 12345 } });
await tryIt('bad signature', {}, token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA'));
const claims = claimsOf(token);
await tryIt('same claims signed with another key', {}, forge(claims, randomBytes(48).toString('base64')));
const none = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${token.split('.')[1]}.`;
await tryIt('alg none, no signature', {}, none);
await tryIt('payload swapped to admin, signature kept', {}, `${token.split('.')[0]}.${Buffer.from(JSON.stringify({ ...claims, role: 'ADMIN' })).toString('base64url')}.${token.split('.')[2]}`);
await tryIt('only the refresh cookie', { headers: { origin: ORIGIN, cookie: demo.cookie } });
await tryIt('only an Authorization header', { headers: { origin: ORIGIN, authorization: `Bearer ${token}` } });
await tryIt('token in the query string', { query: { token } });
await tryIt('token in query and cookie together', { query: { token }, headers: { origin: ORIGIN, cookie: demo.cookie, authorization: `Bearer ${token}` } });
await tryIt('Origin outside WEB_ORIGINS', { headers: { origin: 'https://evil.example' } }, token);
await tryIt('no Origin header', { headers: {} }, token);
await tryIt('Origin: null', { headers: { origin: 'null' } }, token);
await tryIt('Origin with a trailing slash', { headers: { origin: `${ORIGIN}/` } }, token);
await tryIt('Origin of the API itself', { headers: { origin: API } }, token);
await tryIt('main namespace "/", no token', { ns: '' });
await tryIt('main namespace "/", valid token', { ns: '' }, token);
await tryIt('main namespace "/", valid token, other Origin', { ns: '', headers: { origin: 'https://evil.example' } }, token);
await tryIt('namespace /foo, no token', { ns: '/foo' });
await tryIt('namespace /foo, valid token', { ns: '/foo' }, token);
await tryIt('namespace /rt/, valid token', { ns: '/rt/' }, token);
await tryIt('namespace /RT, valid token', { ns: '/RT' }, token);
await tryIt('polling transport only, valid token', { transports: ['polling'] }, token);
await tryIt('default path /socket.io, valid token', { path: '/socket.io' }, token);

const raw = async (name, url, headers = {}) => {
  const r = await fetch(url, { headers: { origin: ORIGIN, ...headers } }).catch((e) => ({ status: `error ${e.cause?.code ?? e.message}`, text: async () => '' }));
  results.push([name, `${r.status} ${(await r.text()).slice(0, 80).replace(/\s+/g, ' ')}`]);
};
await raw('HTTP long-polling on the Engine.IO path', `${via}${PATH}/?EIO=4&transport=polling`);
await raw('HTTP long-polling on /socket.io', `${via}/socket.io/?EIO=4&transport=polling`);
await raw('HTTP long-polling, EIO=3', `${via}${PATH}/?EIO=3&transport=polling`);
await raw('Engine.IO path, websocket transport over plain GET', `${via}${PATH}/?EIO=4&transport=websocket`);

const logout = await http('POST', '/api/v1/auth/logout', { cookie: demo.cookie, headers: { 'x-poke-slot': 'customer', 'cf-connecting-ip': ip } });
const meAfter = await http('GET', '/api/v1/me', { token });
results.push(['logout status', logout.status]);
results.push(['HTTP GET /me with the signed-out session’s access token', meAfter.status]);
await tryIt('handshake with the signed-out session’s access token', {}, token);

const held = existsSync(SAVED) ? JSON.parse(readFileSync(SAVED, 'utf8')) : null;
if (held) {
  const left = held.exp * 1000 - Date.now();
  results.push(['held token seconds past its exp', Math.round(-left / 1000)]);
  if (left < 0) {
    const r = await http('GET', '/api/v1/me', { token: held.token });
    results.push(['HTTP GET /me with the expired token', r.status]);
    await tryIt('handshake with the expired token', {}, held.token);
  }
} else {
  writeFileSync(SAVED, JSON.stringify({ token, exp: claims.exp }), { mode: 0o600 });
  results.push(['held a token for the expiry checks; exp in seconds', claims.exp - Math.floor(Date.now() / 1000)]);
}
log(`via ${via === API ? 'API' : 'web proxy'}`);
for (const [name, r] of results) log(`${name.padEnd(58)} ${r}`);
process.exit(0);
