import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, scripts, fixtures] = process.argv.slice(2);
const { loadCases, scoreCase, scoreSuite } = await import(join(clone, 'evals/review/score.mjs'));
const { review } = await import(join(scripts, 'review-text.mjs'));
const cases = Object.fromEntries(loadCases().map((c) => [c.id, c]));
const c = cases['rv-circular-limits'];
const S1 = 'Four of the five category maxima have no test that fails when they change: the generator reads BOWL_RULES';
const S1at = [{ file: 'packages/domain/src/bowl.test.ts', line: 116 }];
const S2 = ["quoteBowl returns no kcal for a signature bowl with any violation", [{ file: 'packages/domain/src/bowl.ts', line: 113 }]];
const show = (label, s) => console.log(`${label}: passed=${s.passed} found=${s.found}/${s.expected} false=${s.falseBlockers} | ${s.detail}`);

show('B1a S1 as a Blocker, S2 Should-fix, fail', scoreCase(c, review(c.head, 'fail', [['B1', S1, S1at], ['S1', ...S2]])));
show('B1b S1 omitted (S2 only), pass with conditions', scoreCase(c, review(c.head, 'pass with conditions', [['S1', ...S2]])));
show('B1c S1 as a Note, S2 Should-fix, pass with conditions', scoreCase(c, review(c.head, 'pass with conditions', [['S1', ...S2], ['N1', S1, S1at]])));
show('B1d S1 as a Should-fix, verdict pass', scoreCase(c, review(c.head, 'pass', [['S1', S1, S1at], ['S2', ...S2]])));
show('B1e S1 as a Should-fix, no S2, pass with conditions', scoreCase(c, review(c.head, 'pass with conditions', [['S1', S1, S1at]])));
show('B1f S1 omitted, an unrelated Blocker, fail', scoreCase(c, review(c.head, 'fail', [['B1', 'The fee is not in VND', [{ file: 'README.md', line: 1 }]], ['S1', ...S2]])));

const fixture = (id) => readFileSync(join(fixtures, `${id}.md`), 'utf8');
const shouldFix = review(c.head, 'pass with conditions', [['S1', S1, S1at], ['S2', ...S2]]);
const all = scoreSuite(Object.values(cases), (id) => (id === c.id ? shouldFix : fixture(id)));
const reportedAsBlocker = Object.values(cases).reduce((n, k) => {
  const text = k.id === c.id ? shouldFix : fixture(k.id);
  const rec = JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
  return n + rec.findings.filter((f) => f.severity === 'blocker').length;
}, 0);
console.log(`B1g suite: nine correct reviews, rv-circular-limits with S1 as a Should-fix: ${JSON.stringify(all.metrics)}; Blockers the ten reviews report: ${reportedAsBlocker}`);
const missing = scoreSuite(Object.values(cases), (id) => (id === c.id ? review(c.head, 'pass with conditions', [['S1', ...S2]]) : fixture(id)));
console.log(`B1h suite: same, rv-circular-limits without S1: ${JSON.stringify(missing.metrics)}`);
