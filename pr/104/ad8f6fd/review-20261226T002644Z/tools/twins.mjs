import { readFileSync, readdirSync } from 'node:fs';
import { parsePatch } from '<scratch>/clone/evals/planted/lib.mjs';
const squash = (s) => s.replace(/\s+/g, '');
const root = '<scratch>/clone';
for (const id of process.argv.slice(2)) {
  const text = readFileSync(`${root}/evals/planted/cases/${id}/defect.patch`, 'utf8');
  for (const f of parsePatch(text)) {
    const content = readFileSync(`${root}/${f.to}`, 'utf8').split('\n');
    for (const h of f.hunks) for (const l of h.lines) if (l[0] === '-') {
      const exact = content.map((c, i) => c === l.slice(1) ? i + 1 : 0).filter(Boolean);
      const loose = content.map((c, i) => squash(c) === squash(l.slice(1)) ? i + 1 : 0).filter(Boolean);
      console.log(`${id}\t${f.to}\texact@${exact.join(',')}\tloose@${loose.join(',')}\t${l.slice(1).trim().slice(0, 70)}`);
    }
  }
}
