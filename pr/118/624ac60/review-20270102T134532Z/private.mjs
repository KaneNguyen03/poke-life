import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lookup } from 'node:dns/promises';
import os from 'node:os';
const root = process.argv[2];
const files = readdirSync(root, { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
const texts = files.map((f) => [f.slice(root.length + 1), readFileSync(f, 'utf8')]);
const needles = [];
for (const n of Object.keys(process.env).filter((n) => /ANTHROPIC|CLAUDE|^GH_|GITHUB|TOKEN|API_KEY|SECRET/.test(n)).sort()) {
  const v = process.env[n];
  if (v.length >= 5) needles.push([n, v]); else console.log(n, 'value shorter than 5, not counted');
}
const url = process.env.ANTHROPIC_BASE_URL;
if (url) {
  const u = new URL(url);
  needles.push(['endpoint host:port', u.host], ['endpoint host', u.hostname]);
  const a = await lookup(u.hostname, { all: true }).catch(() => []);
  [...new Set(a.map((x) => x.address))].forEach((x, i) => needles.push([`endpoint address ${i + 1}`, x]));
}
needles.push(['machine host name', os.hostname()], ['home path', os.homedir()], ['user name as path', '/' + os.userInfo().username + '/']);
Object.values(os.networkInterfaces()).flat().filter((x) => !x.internal).forEach((x, i) => needles.push([`interface address ${i + 1}`, x.address]));
const count = (t, v) => t.split(v).length - 1;
console.log('files', files.length);
for (const [n, v] of needles) {
  const forms = [v, Buffer.from(v).toString('base64').replace(/=+$/, ''), encodeURIComponent(v), JSON.stringify(v).slice(1, -1)];
  const per = {};
  for (const [f, t] of texts) { const c = count(t, v); if (c) per[f.split('/')[0]] = (per[f.split('/')[0]] ?? 0) + c; }
  const other = [...new Set(forms.slice(1))].filter((x) => x !== v).reduce((s, x) => s + texts.reduce((a, [, t]) => a + count(t, x), 0), 0);
  const publicModel = /MODEL/.test(n) ? ` public model id: ${/^claude-[a-z0-9-]+(\[1m\])?$/.test(v)}` : '';
  console.log(n, 'plain', Object.values(per).reduce((a, b) => a + b, 0), JSON.stringify(per), 'other forms', other + publicModel);
}
const pats = { 'private IPv4': /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})\b/g, 'home paths': /\/home\/(?!runner|node\b)[a-z]+/g, 'tmp mktemp paths': /\/tmp\/tmp\.[A-Za-z0-9]{6,}/g, 'github tokens': /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,})/g };
for (const [n, p] of Object.entries(pats)) {
  const by = {}; const vals = new Set();
  for (const [f, t] of texts) for (const m of t.matchAll(p)) { by[f] = (by[f] ?? 0) + 1; vals.add(m[0]); }
  console.log(n, JSON.stringify(by), 'distinct', vals.size);
}
