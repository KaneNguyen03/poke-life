import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = process.argv[2];
const pre = ['fd', '7a'].join('');
const home = process.env.HOME;
const shapes = [
  ['ipv4 tailnet range', /(?<![0-9.])0*100\.0*(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+/],
  ['ipv4 other non-loopback', /(?<![0-9.])(?!127\.|0\.|10\.0\.0\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)(?:\d{1,3}\.){3}\d{1,3}(?![0-9.])/],
  ['ipv6 tailnet prefix', new RegExp(`${pre}:115c:a1e0(?::|%3a)`, 'i')],
  ['ts.net host', /[a-z0-9-]+\.ts\.net/i],
  ['report service with a host', /[a-z0-9.-]+(?::\d+)?\/allure-docker-service/i],
  ['token shape', /\b(?:ghp_|gho_|ghs_|github_pat_|sk-ant-|AKIA)[A-Za-z0-9_]{8,}/],
  ['home path', new RegExp(home.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))],
];
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const counts = {};
for (const f of walk(root)) {
  readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    for (const [name, re] of shapes) if (re.test(l)) { console.log(`${relative(root, f)}:${i + 1}: ${name}`); counts[name] = (counts[name] ?? 0) + 1; }
  });
}
console.log('counts', JSON.stringify(counts));
