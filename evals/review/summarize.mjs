#!/usr/bin/env node
// summarize.mjs <store>: re-scores every review in a run store with score.mjs and prints the
// results table (Markdown) used in evals/review/results/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { score } from './score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const store = process.argv[2];
const rows = [];
for (const id of readdirSync(store).filter((d) =>
  existsSync(join(here, 'cases', d, 'case.json')),
)) {
  const c = JSON.parse(readFileSync(join(here, 'cases', id, 'case.json'), 'utf8'));
  for (const arm of ['A', 'B']) {
    const dir = join(store, id, arm);
    if (!existsSync(join(dir, 'review.md'))) continue;
    const s = score(c, readFileSync(join(dir, 'review.md'), 'utf8'));
    const read = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8').trim() : '');
    rows.push({
      id,
      kind: c.kind,
      arm,
      ...s,
      seconds: read('seconds.txt'),
      cost: Number(read('cost.txt') || 0),
    });
  }
}
const out = [
  '| Case | Kind | Arm | Found | Severity | Verdict | Pass | Evidence | Seconds | Cost $ |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: |',
];
for (const r of rows)
  out.push(
    `| ${r.id} | ${r.kind} | ${r.arm} | ${r.found ? 'yes' : 'no'} | ${[...new Set(r.severity)].join(', ') || '-'} | ${r.verdict.replace(/\|/g, '/').slice(0, 60)} | ${r.pass ? '**PASS**' : 'fail'} | ${Object.values(r.evidence).filter(Boolean).length}/4 ${Object.entries(
      r.evidence,
    )
      .filter(([, v]) => !v)
      .map(([k]) => `no ${k}`)
      .join(', ')} | ${r.seconds} | ${r.cost.toFixed(2)} |`,
  );
for (const arm of ['A', 'B']) {
  const a = rows.filter((r) => r.arm === arm);
  out.push(
    '',
    `Arm ${arm}: ${a.filter((r) => r.pass).length}/${a.length} cases passed, evidence ${a.reduce((s, r) => s + Object.values(r.evidence).filter(Boolean).length, 0)}/${a.length * 4}, ${a.reduce((s, r) => s + Number(r.seconds || 0), 0)} s, $${a.reduce((s, r) => s + r.cost, 0).toFixed(2)}.`,
  );
}
console.log(out.join('\n'));
