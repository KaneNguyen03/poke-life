// usage: node argv-sampler.mjs <values file: one secret per line> <stop file> <out json>
// Reads every process's argv from /proc until <stop file> exists. Records how many samples were
// taken, how many argv lines held each secret (by index, never the value), and the distinct argv
// lines of pg_dump, pg_restore, psql and curl processes.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [, , valuesFile, stopFile, outFile] = process.argv;
const values = readFileSync(valuesFile, 'utf8').split('\n').filter(Boolean);
const hits = values.map(() => 0);
const seen = new Set();
let samples = 0;
const self = String(process.pid);
const watch = /(^|\/)(pg_dump|pg_restore|psql|curl|prisma|schema-engine)\b/;
while (!existsSync(stopFile)) {
  samples += 1;
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid) || pid === self) continue;
    let argv;
    try {
      argv = readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ').trim();
    } catch {
      continue;
    }
    if (!argv) continue;
    values.forEach((value, index) => {
      if (argv.includes(value)) {
        hits[index] += 1;
        seen.add(`SECRET#${index} in: ${argv.split(' ')[0]}`);
      }
    });
    if (watch.test(argv.split(' ')[0] ?? '') || / (pg_dump|pg_restore) /.test(` ${argv} `)) {
      let line = argv;
      values.forEach((value, index) => (line = line.replaceAll(value, `<SECRET#${index}>`)));
      seen.add(line);
    }
  }
}
writeFileSync(outFile, JSON.stringify({ samples, hitsBySecretIndex: hits, argv: [...seen] }, null, 1));
