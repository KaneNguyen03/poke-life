// Usage: node ps-sampler.mjs <password-file> <stop-file> <out-file>
// Samples every process's arguments every 100 ms until <stop-file> exists. Writes each process
// whose arguments hold the password, with the password replaced, and when it was first and last seen.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const [passwordFile, stopFile, outFile] = process.argv.slice(2);
const password = readFileSync(passwordFile, 'utf8').trim();
const seen = new Map();
let samples = 0;
const start = Date.now();
while (!existsSync(stopFile)) {
  const ps = execFileSync('ps', ['-eww', '-o', 'pid=,user=,args='], { encoding: 'utf8' });
  samples++;
  const now = Date.now() - start;
  for (const line of ps.split('\n')) {
    if (!line.includes(password)) continue;
    const [pid, user, ...args] = line.trim().split(/\s+/);
    const shown = args.join(' ').replaceAll(password, '<POSTGRES_PASSWORD>');
    const entry = seen.get(pid) ?? { user, shown, first: now, last: now, times: 0 };
    entry.last = now;
    entry.times++;
    seen.set(pid, entry);
  }
  await sleep(100);
}
const lines = [`samples: ${samples} over ${((Date.now() - start) / 1000).toFixed(1)} s`];
lines.push(`processes whose arguments held POSTGRES_PASSWORD: ${seen.size}`);
for (const [pid, e] of seen)
  lines.push(
    `pid ${pid} (host user ${e.user}) seen ${e.times} times, from ${(e.first / 1000).toFixed(1)} s to ${(e.last / 1000).toFixed(1)} s: ${e.shown}`,
  );
writeFileSync(outFile, lines.join('\n') + '\n');
