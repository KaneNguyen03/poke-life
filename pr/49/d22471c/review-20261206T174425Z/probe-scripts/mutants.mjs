import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const C = '/tmp/tmp.nerPtrw654/clone';
const V = `${C}/scripts/qa/review-verdict.mjs`;
const only = process.argv[2];
const M = [
  ['M1 pass accepted with a checklist fail', V, "    if (failed.length) out.push(`verdict pass with the checklist fail ${failed.join(', ')}`);\n", ''],
  ['M2 pass with conditions needs no should-fix', V, "    if (!shouldFix.length) out.push('verdict pass with conditions without a should-fix');\n", ''],
  ['M3 the first json block is the record, not the last', V, "filter((b) => b.info === 'json').at(-1)", "filter((b) => b.info === 'json').at(0)"],
  ['M4 text allowed between the record and the verdict line', V, 'if (lines.slice(block.end + 1, lastIndex).some((l) => l.trim()))', 'if (false)'],
  ['M5 commit compared by its first 7 characters (first line)', V, 'if (reviewed && record.commit !== reviewed)', 'if (reviewed && record.commit.slice(0, 7) !== reviewed.slice(0, 7))'],
  ['M6 commit_id compared by its first 7 characters', V, 'if (commitId && record.commit !== commitId)', 'if (commitId && record.commit.slice(0, 7) !== commitId.slice(0, 7))'],
  ['M7 no_secrets may be n/a', V, '  no_secrets: ALWAYS_RUN,', '  no_secrets: ANY_RESULT,'],
  ['M8 an unknown checklist key is refused', V, '  for (const [key, allowed] of Object.entries(CHECKLIST)) {', "  for (const k of Object.keys(checklist)) if (!has(CHECKLIST, k)) out.push(`checklist has the unknown key ${code(k)}`);\n  for (const [key, allowed] of Object.entries(CHECKLIST)) {"],
  ['M9 an unknown key is printed without code()', V, 'has the unknown key ${code(key)}', 'has the unknown key ${key}'],
  ['M10 the oldest QA review on the head is judged', V, '.sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at))\n        .at(-1);', '.sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at))\n        .at(0);'],
  ['M11 a review with no submitted_at counts as newest', V, ".filter((r) => typeof r.submitted_at === 'string')", ".map((r) => ({ ...r, submitted_at: r.submitted_at ?? '9999-12-31T00:00:00Z' }))"],
  ['M12 pass with conditions may carry a blocker', V, '    if (blockers.length)\n      out.push(`verdict pass with conditions with the blocker ${blockers.join(\', \')}`);\n', ''],
  ['M13 fail needs no blocker', V, "  if (record.verdict === 'fail' && !blockers.length) out.push('verdict fail without a blocker');\n", ''],
  ['M14 a checklist item may carry other keys', V, '!Object.keys(item).every((k) => CHECKLIST_ITEM_KEYS.includes(k))', 'false'],
  ['M15 a --review not on the PR passes', V, "if (!review) fail(`review ${started} is not on #${pr}`, 2);", "if (!review) { console.log('review-verdict: not on the PR'); process.exit(0); }"],
  ['M16 a QA review from another account counts', V, 'return { all, isQa: (r) => isQaReview(r, owner) };', "return { all, isQa: (r) => isQaReview({ ...r, user: { login: owner } }, owner) };"],
  ['M17 duplicate ids allowed', V, '    if (seen.has(f.id)) out.push(`finding id ${code(f.id)} is used twice`);\n', ''],
  ['M18 a checklist reason may be empty', V, "if (typeof item.reason !== 'string' || !item.reason.trim())", 'if (false)'],
  ['M19 head with no QA review exits 0', V, "so nothing says it passed`,\n        );\n        process.exit(1);", "so nothing says it passed`,\n        );\n        process.exit(0);"],
  ['M20 trailing text after the verdict line ignored (last line = last verdict-looking line)', V, 'const lastIndex = lines.findLastIndex((l) => l.trim());', "const lastIndex = lines.findLastIndex((l) => /^Verdict: /.test(l.trim()));"],
];
const run = (cmd, args) => spawnSync(cmd, args, { cwd: C, encoding: 'utf8', maxBuffer: 64 << 20 });
for (const [name, file, from, to] of M) {
  if (only && !name.startsWith(only + ' ')) continue;
  const orig = readFileSync(file, 'utf8');
  const count = orig.split(from).length - 1;
  if (count !== 1) {
    console.log(`SKIP ${name}: pattern found ${count} times`);
    continue;
  }
  writeFileSync(file, orig.replace(from, to));
  const r = run('node', ['scripts/qa/review-verdict.test.mjs']);
  const fails = r.stdout.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5));
  const tail = r.stdout.trim().split('\n').at(-1);
  console.log(`${r.status === 0 ? 'SURVIVED' : 'KILLED  '} ${name} | exit ${r.status} | ${tail}${fails.length ? ' | by: ' + fails.join('; ') : ''}`);
  writeFileSync(file, orig);
}
const diff = run('git', ['status', '--porcelain', '--', 'scripts/qa/review-verdict.mjs']);
console.log(`restored: ${diff.stdout.trim() === '' ? 'yes' : 'NO ' + diff.stdout}`);
