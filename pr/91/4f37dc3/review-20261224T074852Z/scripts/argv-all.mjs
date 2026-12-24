// usage: node argv-all.mjs <stop file> <out file>: every distinct argv seen in /proc until <stop file> exists
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [, , stopFile, outFile] = process.argv;
const seen = new Set();
let samples = 0;
while (!existsSync(stopFile)) {
  samples += 1;
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid) || pid === String(process.pid)) continue;
    try {
      const argv = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ').trim();
      if (argv) seen.add(argv);
    } catch {}
  }
}
writeFileSync(outFile, `${samples}\n${[...seen].join('\n')}\n`, { mode: 0o600 });
