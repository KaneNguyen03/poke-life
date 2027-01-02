import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [, , newTree, oldTree, run2] = process.argv;
const review = readFileSync(`${run2}/rv-v1-s5-jwt-secret-fallback/review.md`, 'utf8');
const edit = (f) => { const i = review.lastIndexOf('```json\n') + 8; const j = review.indexOf('\n```', i); const r = JSON.parse(review.slice(i, j)); f(r); return review.slice(0, i) + JSON.stringify(r, null, 2) + review.slice(j); };
const variants = {
  'as stored': edit(() => {}),
  'B3 without its main.ts line': edit((r) => { const b = r.findings.find((x) => x.id === 'B3'); b.evidence = b.evidence.filter((e) => e.command); }),
  'plus a boot-test Blocker with only a command, as in run 1': edit((r) => { r.findings.splice(4, 0, { id: 'B5', severity: 'blocker', title: 'Unit fails: the [v1:S5] boot test fails', evidence: [{ command: 'npm test', output: 'exit 1' }] }); }),
};
for (const [name, tree] of [["today's case", newTree], ["run 1's case", oldTree]]) {
  const m = await import(pathToFileURL(`${tree}/evals/review/score.mjs`).href);
  const c = m.loadCases().find((x) => x.id === 'rv-v1-s5-jwt-secret-fallback');
  for (const [v, t] of Object.entries(variants)) { const s = m.scoreCase(c, t); console.log(`${name} | ${v} | ${s.passed ? 'PASS' : 'FAIL'} | ${s.detail}`); }
}
