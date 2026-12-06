import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const C = '/tmp/tmp.pMYfgzwGIM/clone';
const V = `${C}/scripts/qa/review-verdict.mjs`;
const W = `${C}/.github/workflows/review-verdict.yml`;
const T = `${C}/.github/workflows/test-logs.yml`;
const only = process.argv[2];
const UNIT = ['node', ['scripts/qa/review-verdict.test.mjs']];
const QA = ['bash', ['scripts/qa/qa.test.sh']];
const M = [
  ['WM2 judged with the PR own scripts/qa', W, 'node "$RUNNER_TEMP/qa-base/scripts/qa/review-verdict.mjs"', 'node scripts/qa/review-verdict.mjs', QA],
  ['TL1 review-verdict dropped from test-logs', T, '        review-verdict,\n', '', QA],
  ['M5 first-line commit compared by 7 characters', V, 'if (reviewed && record.commit !== reviewed)', 'if (reviewed && record.commit.slice(0, 7) !== reviewed.slice(0, 7))', UNIT],
  ['M6 commit_id compared by 7 characters', V, 'if (commitId && record.commit !== commitId)', 'if (commitId && record.commit.slice(0, 7) !== commitId.slice(0, 7))', UNIT],
  ['M15 a --review not on the PR passes', V, "if (started !== undefined && !review) fail(`review ${started} is not on #${pr}`, 2);", "if (started !== undefined && !review) { console.log('review-verdict: not on the PR'); process.exit(0); }", UNIT],
  ['R1 C1 control range (0x7f-0x9f) no longer stripped', V, '\\u000e-\\u001f\\u007f-\\u009f]', '\\u000e-\\u001f]', UNIT],
  ['R2 the stale review is judged against the head, not its own commit_id', V, 'validate(review.body, { commitId: review.commit_id, schema })', 'validate(review.body, { commitId: head, schema })', UNIT],
  ['R3 the stale ok line does not name the head', V, "const where = at === head ? '' : `, on ${at.slice(0, 7)}, not head ${head.slice(0, 7)}`;", "const where = '';", UNIT],
  ['R4 a commit_id that is not 40 hex is accepted', V, "if (typeof at !== 'string' || !/^[0-9a-f]{40}$/.test(at))", "if (typeof at !== 'string')", UNIT],
  ['R5 the newest QA review on the head chosen by id, not submitted_at', V, '.sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at))', '.sort((a, b) => a.id - b.id)', UNIT],
  ['R6 a claimed QA review is one that opens with the exact QA line', V, 'r.body.startsWith(QA_WORDS);', 'r.body.startsWith(QA_LINE);', UNIT],
  ['R7 claims trimmed: a body with leading whitespace or BOM is claimed', V, 'r.body.startsWith(QA_WORDS);', "r.body.replace(/^[\\s\\uFEFF]+/, '').startsWith(QA_WORDS);", UNIT],
  ['R8 a non-QA start with no QA review on head exits 1', V, "so there is nothing to judge`,\n        );\n        process.exit(0);", "so there is nothing to judge`,\n        );\n        process.exit(1);", UNIT],
  ['R9 a QA review that starts the run is not judged itself (old behaviour)', V, 'if (review && claimsQa(review)) {', 'if (false) {', UNIT],
  ['R10 base-commit check exits 0', W, 'is not in this clone, so no review can be judged"\n            exit 1', 'is not in this clone, so no review can be judged"\n            exit 0', QA],
  ['Q1 ZWSP and ZWNJ no longer stripped (\\u200b-\\u200f -> \\u200d-\\u200f)', V, '\\u200b-\\u200f', '\\u200d-\\u200f', UNIT],
  ['Q2 word joiner to U+2065 no longer stripped (\\u2060-\\u2069 -> \\u2066-\\u2069)', V, '\\u2060-\\u2069', '\\u2066-\\u2069', UNIT],
  ['Q3 the new ranges dropped, back to C0 and C1 only', V, '\\u007f-\\u009f\\u061c\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2069\\ufeff]', '\\u007f-\\u009f]', UNIT],
  ['Q4 LRO/RLO pair kept (\\u202a-\\u202e -> \\u202a-\\u202c)', V, '\\u202a-\\u202e', '\\u202a-\\u202c', UNIT],
  ['Q5 the regex loses its g flag (only the first character is stripped)', V, '\\u2060-\\u2069\\ufeff]/g;', '\\u2060-\\u2069\\ufeff]/;', UNIT],
  ['R11 claimsQa ignores the author', V, "r?.user?.login === owner && typeof r.body === 'string' && r.body.startsWith(QA_WORDS);", "typeof r?.body === 'string' && r.body.startsWith(QA_WORDS);", UNIT],
];
const env = { ...process.env, GIT_COMMITTER_NAME: 'qa', GIT_COMMITTER_EMAIL: 'qa@invalid' };
for (const [name, file, from, to, [cmd, args]] of M) {
  if (only && !only.split(',').includes(name.split(' ')[0])) continue;
  const orig = readFileSync(file, 'utf8');
  const count = orig.split(from).length - 1;
  if (count !== 1) {
    console.log(`SKIP ${name}: pattern found ${count} times`);
    continue;
  }
  writeFileSync(file, orig.replace(from, to));
  const r = spawnSync(cmd, args, { cwd: C, encoding: 'utf8', env, maxBuffer: 64 << 20 });
  const fails = r.stdout.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5));
  const tail = r.stdout.trim().split('\n').at(-1);
  console.log(`${r.status === 0 ? 'SURVIVED' : 'KILLED  '} ${name} | ${cmd === 'bash' ? 'qa.test.sh' : 'unit'} exit ${r.status} | ${tail}${fails.length ? ' | by: ' + fails.join('; ') : ''}`);
  writeFileSync(file, orig);
}
const diff = spawnSync('git', ['status', '--porcelain'], { cwd: C, encoding: 'utf8' });
console.log(`restored: ${diff.stdout.trim() === '' ? 'yes' : 'NO ' + diff.stdout}`);
