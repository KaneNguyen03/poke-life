import { execFileSync } from 'node:child_process';
const read = (ref) => JSON.parse(execFileSync('git', ['show', `${ref}:package-lock.json`], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const a = read('origin/main').packages, b = read('71bda5dd026861c379b28e5bed65d599fa57e924').packages;
const added = [], removed = [], changed = [];
for (const k of Object.keys(b)) if (!(k in a)) added.push(k); else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) changed.push(k);
for (const k of Object.keys(a)) if (!(k in b)) removed.push(k);
console.log('ADDED', added.length);
for (const k of added) { const p = b[k]; console.log(' ', k, p.version, p.hasInstallScript ? 'INSTALL-SCRIPT' : '', p.dev ? 'dev' : '', p.optional ? 'optional' : '', p.license ?? ''); }
console.log('REMOVED', removed.length, removed.join(' '));
console.log('CHANGED', changed.length);
for (const k of changed) {
  const keys = new Set([...Object.keys(a[k]), ...Object.keys(b[k])]);
  for (const f of keys) if (JSON.stringify(a[k][f]) !== JSON.stringify(b[k][f])) console.log(' ', k || '(root)', f, JSON.stringify(a[k][f]), '->', JSON.stringify(b[k][f]));
}
const vers = (name) => Object.entries(b).filter(([k]) => k.endsWith(`node_modules/${name}`)).map(([k, v]) => `${k}@${v.version}`);
for (const n of ['ws', 'socket.io', 'socket.io-client', 'engine.io', 'engine.io-client', 'socket.io-parser', 'socket.io-adapter', '@nestjs/core', '@nestjs/websockets', '@nestjs/platform-socket.io', 'debug', 'cookie', 'cors', 'accepts', 'base64id'])
  console.log('VERSIONS', n, JSON.stringify(vers(n)));
