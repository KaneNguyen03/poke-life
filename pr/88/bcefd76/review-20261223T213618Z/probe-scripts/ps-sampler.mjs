import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const [valuesFile, stopFile, outFile] = process.argv.slice(2);
const values = readFileSync(valuesFile, 'utf8').trim().split('\n');
const names = ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN'];
const users = Object.fromEntries(
  readFileSync('/etc/passwd', 'utf8').trim().split('\n').map((l) => l.split(':')).map((f) => [f[2], f[0]]),
);
const seen = new Map();
const t0 = Date.now();
let sweeps = 0;
const gaps = [];
let last = Date.now();
while (!existsSync(stopFile)) {
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    let cmd;
    try {
      cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ').trim();
    } catch {
      continue;
    }
    const hit = values.findIndex((v) => cmd.includes(v));
    if (hit === -1) continue;
    let uid = '?';
    try {
      uid = String(statSync(`/proc/${pid}`).uid);
    } catch {}
    let redacted = cmd;
    values.forEach((v, i) => (redacted = redacted.split(v).join(`<${names[i]}>`)));
    const now = (Date.now() - t0) / 1000;
    const s = seen.get(pid) ?? { first: now, count: 0, user: users[uid] ?? uid, cmd: redacted };
    s.last = now;
    s.count++;
    seen.set(pid, s);
  }
  sweeps++;
  const n = Date.now();
  gaps.push(n - last);
  last = n;
}
gaps.sort((a, b) => a - b);
const lines = [
  `sweeps of /proc/*/cmdline: ${sweeps} over ${((Date.now() - t0) / 1000).toFixed(1)} s, median gap ${gaps[gaps.length >> 1]} ms, max ${gaps.at(-1)} ms`,
  `processes whose command line held a throwaway secret: ${seen.size}`,
  ...[...seen.values()].map(
    (s) => `  user ${s.user}, seen ${s.count} sweeps, ${s.first.toFixed(2)} s to ${s.last.toFixed(2)} s: ${s.cmd.slice(0, 260)}`,
  ),
];
writeFileSync(outFile, lines.join('\n') + '\n');
