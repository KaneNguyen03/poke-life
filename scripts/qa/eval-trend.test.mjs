import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isReviewRun, PAGE, rowsIn, trendOf } from './eval-trend.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let pass = 0;
let fail = 0;
const test = (name, fn) => {
  try {
    fn();
    pass++;
    console.log(`ok   ${name}`);
  } catch (e) {
    fail++;
    console.log(`FAIL ${name}\n     ${e.message.split('\n').join('\n     ')}`);
  }
};

const ID = ['-c', 'user.name=eval-trend-test', '-c', 'user.email=eval-trend-test@invalid'];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
const scratch = mkdtempSync(join(tmpdir(), 'eval-trend-test-'));
const tree = join(scratch, 'tree');
for (const p of ['scripts/qa', 'evals/review', '.claude/skills/review-pr'])
  cpSync(join(ROOT, p), join(tree, p), { recursive: true });
git('-C', tree, 'init', '-q');
git('-C', tree, 'add', '-A');
git('-C', tree, ...ID, 'commit', '-qm', 'scratch tree');

const node = (args, env = {}) =>
  spawnSync(process.execPath, args, {
    cwd: tree,
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_REPOSITORY: 'o/r',
      GIT_AUTHOR_NAME: 'eval-trend-test',
      GIT_AUTHOR_EMAIL: 'eval-trend-test@invalid',
      GH_TOKEN: '',
      GITHUB_TOKEN: '',
      ANTHROPIC_AUTH_TOKEN: '',
      ANTHROPIC_API_KEY: '',
      ...env,
    },
  });
const reviews = join(scratch, 'reviews');
const stored = join(scratch, 'stored');
const fixtures = node([join(tree, 'evals/review/score.test.mjs'), '--fixtures', reviews]);
assert.equal(fixtures.status, 0, fixtures.stdout + fixtures.stderr);
const scored = node([
  join(tree, 'evals/review/score.mjs'),
  reviews,
  '--store',
  stored,
  '--model',
  'claude-opus-5-5',
  '--prompt',
  join(tree, 'evals/review/prompt.md'),
  '--ref',
  'fixture-branch',
]);
assert.equal(scored.status, 0, scored.stdout + scored.stderr);
const REAL = JSON.parse(readFileSync(join(stored, 'results.json'), 'utf8'));
const CURRENT = REAL.subject;

const runOf = (started, found, falseBlockers = 0, expected = REAL.metrics.expected_blockers) => {
  return {
    ...REAL,
    started,
    metrics: {
      blocker_recall: found / expected,
      expected_blockers: expected,
      found_blockers: found,
      false_blockers: falseBlockers,
    },
  };
};
const EMPTY = {
  ...REAL,
  cases: 0,
  passed: 0,
  failed: 0,
  outcomes: [],
  metrics: { blocker_recall: null, expected_blockers: 0, found_blockers: 0, false_blockers: 0 },
};
const at = (folder, file) => ({
  path: `evals/review/${folder}/results.json`,
  text: typeof file === 'string' ? file : JSON.stringify(file),
});
const E = REAL.metrics.expected_blockers;
const PLANTED = {
  schema: 1,
  suite: 'planted-pr',
  commit: REAL.commit,
  event: 'pull_request',
  ref: 'b',
  started: '2026-12-21T00:00:00Z',
  run: 1,
  attempt: 1,
  pull_requests: [1],
  source: 'ci/2026-12-21/planted-defects-1-1-abcdef0/reports/planted-defects/results.json',
  cases: 52,
  passed: 0,
  failed: 52,
  outcomes: Array.from({ length: 52 }, (_, i) => ({
    id: `p${i}`,
    outcome: 'failed',
    detail: 'SURVIVED',
  })),
};

test('proof 10: a results file the scorer stores is a review run, shown as a row and listed as no failure', () => {
  assert.ok(isReviewRun(REAL));
  const t = trendOf([at('20261220T100000Z', REAL)], CURRENT);
  assert.equal(t.runs.length, 1);
  assert.deepEqual(t.failing, []);
  assert.deepEqual(t.problems, []);
  assert.equal(rowsIn(t.page), 1);
  assert.match(t.page, /^Current: /m);
  assert.match(
    t.page,
    new RegExp(
      `^\\| \`${REAL.started}\` \\| \`20261220T100000Z\` \\| \`${REAL.commit.slice(0, 7)}\` \\| \`claude-opus-5-5\` \\| ${REAL.cases}/${REAL.cases} \\| ${E}/${E} \\(100\\.0 %\\) \\| 0 \\|  \\|  \\|$`,
      'm',
    ),
  );
});

test('a file that breaks the format, is not a review run, or has figures that disagree is listed and fails --check', () => {
  const t = trendOf(
    [
      at('20261220T100000Z', REAL),
      at('20261220T110000Z', '{ not json'),
      at('20261220T120000Z', { ...REAL, suite: 'planted-pr' }),
      at('20261220T130000Z', { ...REAL, metrics: { ...REAL.metrics, blocker_recall: 0.5 } }),
      at('20261220T140000Z', { ...REAL, subject: undefined }),
    ],
    CURRENT,
  );
  assert.equal(t.runs.length, 1);
  assert.equal(t.failing.length, 4);
  assert.equal(t.problems.length, 4);
  assert.match(t.page, /^- `evals\/review\/20261220T110000Z\/results\.json`$/m);
});

test('proof 6: Blocker recall 1 and then 0.8 gets the drop mark, and so does a run of 0 cases', () => {
  const two = trendOf(
    [
      at('a', runOf('2026-12-20T10:00:00Z', 5, 0, 5)),
      at('b', runOf('2026-12-20T11:00:00Z', 4, 0, 5)),
    ],
    CURRENT,
  );
  assert.equal(two.runs[0].folder, 'b');
  assert.match(
    two.page,
    /\| \*\*DROP\*\*: Blocker recall 4\/5 \(80\.0 %\) < 5\/5 \(100\.0 %\) \|$/m,
  );
  assert.deepEqual(
    two.problems.map((p) => p.split(':')[0]),
    ['the newest run carries the drop mark'],
  );
  const three = trendOf(
    [
      at('a', runOf('2026-12-20T10:00:00Z', E)),
      at('b', runOf('2026-12-20T11:00:00Z', E - 1)),
      at('c', { ...EMPTY, started: '2026-12-20T12:00:00Z' }),
    ],
    CURRENT,
  );
  assert.match(three.page, /`c` .*\| \*\*DROP\*\*: no cases \|$/m);
  assert.equal(three.problems.length, 1);
  const better = trendOf(
    [at('a', runOf('2026-12-20T10:00:00Z', E - 1)), at('b', runOf('2026-12-20T11:00:00Z', E))],
    CURRENT,
  );
  assert.deepEqual(better.problems, []);
  assert.doesNotMatch(better.page, /DROP/);
});

test('more false Blockers than the run before is a drop too', () => {
  const t = trendOf(
    [at('a', runOf('2026-12-20T10:00:00Z', E, 0)), at('b', runOf('2026-12-20T11:00:00Z', E, 2))],
    CURRENT,
  );
  assert.match(t.page, /\*\*DROP\*\*: false Blockers 2 > 0/);
  assert.equal(t.problems.length, 1);
});

test('STALE names each watched file that changed, and keeps the last figures', () => {
  for (const key of ['skill', 'prompt', 'runner']) {
    const t = trendOf([at('a', REAL)], { ...CURRENT, [key]: '0'.repeat(40) });
    assert.match(t.page, /^\*\*STALE\*\*: .* a new full run needs Kane's word first \(/m);
    assert.equal(t.stale.join(), key);
    assert.equal(rowsIn(t.page), 1);
  }
  const [first] = Object.keys(CURRENT.cases);
  const removed = Object.fromEntries(Object.entries(CURRENT.cases).filter(([k]) => k !== first));
  assert.deepEqual(trendOf([at('a', REAL)], { ...CURRENT, cases: removed }).stale, ['cases']);
  assert.deepEqual(trendOf([at('a', REAL)], { ...CURRENT, model: 'other' }).stale, []);
});

test('STALE is read from the newest run, not from an older one', () => {
  const OLD = { ...REAL.subject, skill: '0'.repeat(40) };
  const fresh = trendOf(
    [
      at('a', { ...runOf('2026-12-20T10:00:00Z', E), subject: OLD }),
      at('b', runOf('2026-12-20T11:00:00Z', E)),
    ],
    CURRENT,
  );
  assert.deepEqual(fresh.stale, []);
  assert.match(fresh.page, /^Current: /m);
  const stale = trendOf(
    [
      at('a', runOf('2026-12-20T10:00:00Z', E)),
      at('b', { ...runOf('2026-12-20T11:00:00Z', E), subject: OLD }),
    ],
    CURRENT,
  );
  assert.deepEqual(stale.stale, ['skill']);
  assert.match(stale.page, /^\*\*STALE\*\*: the review skill changed/m);
});

test('text from a results file is shown in code spans that cannot split a cell', () => {
  const t = trendOf(
    [at('x', { ...REAL, subject: { ...REAL.subject, model: 'a | b](https://evil.example)' } })],
    CURRENT,
  );
  assert.match(t.page, /`a \\\| b\]\(https:\/\/evil\.example\)`/);
});

const bare = (name) => {
  const dir = join(scratch, `${name}.git`);
  git('init', '-q', '--bare', dir);
  return dir;
};
const seed = (remote, files) => {
  const w = mkdtempSync(join(scratch, 'seed-'));
  git('init', '-q', w);
  if (git('-C', remote, 'for-each-ref', 'refs/heads/qa-logs')) {
    git('-C', w, 'fetch', '-q', remote, 'qa-logs');
    git('-C', w, 'checkout', '-q', '-B', 'qa-logs', 'FETCH_HEAD');
  } else git('-C', w, 'checkout', '-q', '--orphan', 'qa-logs');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(w, path)), { recursive: true });
    writeFileSync(join(w, path), text);
  }
  git('-C', w, 'add', '-A');
  git('-C', w, ...ID, 'commit', '-qm', 'fixture');
  git('-C', w, 'push', '-q', remote, 'HEAD:refs/heads/qa-logs');
  rmSync(w, { recursive: true, force: true });
};
const trend = (remote, ...args) =>
  node([join(tree, 'scripts/qa/eval-trend.mjs'), ...args], { QA_LOGS_REMOTE: remote });
const pageOn = (remote) => {
  try {
    return git('-C', remote, 'show', `qa-logs:${PAGE}`);
  } catch {
    return null;
  }
};
const commits = (remote) => Number(git('-C', remote, 'rev-list', '--count', 'qa-logs'));
const json = (file) => `${JSON.stringify(file, null, 2)}\n`;
const edited = (path, from, to, fn) => {
  const file = join(tree, path);
  const before = readFileSync(file, 'utf8');
  assert.ok(before.includes(from), `${path} holds no ${from}`);
  writeFileSync(file, before.replace(from, to));
  try {
    fn();
  } finally {
    writeFileSync(file, before);
  }
};

test('proof 9: no qa-logs, or a qa-logs without a review run: exit 1, and no page on the remote', () => {
  const none = bare('none');
  for (const mode of [[], ['--check'], ['--save']]) {
    const r = trend(none, ...mode);
    assert.equal(r.status, 1, r.stdout + r.stderr);
  }
  assert.equal(pageOn(none), null);
  const other = bare('other');
  seed(other, {
    'qa-log.md': 'x\n',
    'evals/planted-pr/20261221T000000Z-1-1-abcdef0/results.json': json(PLANTED),
  });
  const r = trend(other, '--save');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /no valid review run/);
  assert.equal(pageOn(other), null);
});

test('proof 7: a planted folder at 0 of 52 gets no row and cannot turn the page red', () => {
  const remote = bare('planted');
  seed(remote, {
    'evals/planted-pr/20261221T000000Z-1-1-abcdef0/results.json': json(PLANTED),
    'evals/review/20261220T100000Z/results.json': json(REAL),
  });
  const page = trend(remote);
  assert.equal(page.status, 0, page.stdout + page.stderr);
  assert.equal(rowsIn(page.stdout), 1);
  assert.doesNotMatch(page.stdout, /planted|0\/52/);
  const check = trend(remote, '--check');
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

test('proof 1: one character more in the review skill marks the page STALE, and --check exits 1', () => {
  const remote = bare('skill');
  seed(remote, { 'evals/review/20261220T100000Z/results.json': json(REAL) });
  assert.equal(trend(remote, '--check').status, 0);
  edited('.claude/skills/review-pr/SKILL.md', '# Review one PR', '# Review one PR.', () => {
    const page = trend(remote);
    assert.equal(page.status, 0, page.stderr);
    assert.match(page.stdout, /^\*\*STALE\*\*: the review skill changed/m);
    assert.equal(rowsIn(page.stdout), 1);
    const check = trend(remote, '--check');
    assert.equal(check.status, 1, check.stdout + check.stderr);
    assert.match(check.stdout, /STALE: the review skill changed/);
  });
});

test('proof 4: another model literal in the runner marks the page STALE, and --check exits 1', () => {
  const remote = bare('model');
  seed(remote, { 'evals/review/20261220T100000Z/results.json': json(REAL) });
  edited('evals/review/run-case.sh', 'model=claude-opus-5-5', 'model=claude-opus-5-6', () => {
    const page = trend(remote);
    assert.match(page.stdout, /^\*\*STALE\*\*: the runner changed/m);
    assert.equal(trend(remote, '--check').status, 1);
  });
});

test('proof 6: the drop mark through the remote, and --check exits 1 on it', () => {
  const remote = bare('drop');
  seed(remote, {
    'evals/review/20261220T100000Z/results.json': json(runOf('2026-12-20T10:00:00Z', E)),
    'evals/review/20261220T110000Z/results.json': json(runOf('2026-12-20T11:00:00Z', E - 1)),
  });
  const check = trend(remote, '--check');
  assert.equal(check.status, 1, check.stdout + check.stderr);
  assert.match(check.stdout, /the newest run carries the drop mark: Blocker recall/);
});

test('proof 11: the published page turns STALE when a later change to the skill rebuilds it', () => {
  const remote = bare('published');
  seed(remote, { 'evals/review/20261220T100000Z/results.json': json(REAL) });
  const first = trend(remote, '--save');
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(pageOn(remote), /^Current: /m);
  const saved = commits(remote);
  const again = trend(remote, '--save');
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.equal(commits(remote), saved, 'the same page is saved again as a new commit');
  edited('.claude/skills/review-pr/SKILL.md', '# Review one PR', '# Review one PR.', () => {
    const stale = trend(remote, '--save');
    assert.equal(stale.status, 0, stale.stdout + stale.stderr);
  });
  assert.match(pageOn(remote), /^\*\*STALE\*\*: the review skill changed/m);
  assert.equal(rowsIn(pageOn(remote)), 1);
});

test('no silent shrink: a page with fewer rows than the saved one is not saved', () => {
  const remote = bare('shrink');
  seed(remote, {
    'evals/review/20261220T100000Z/results.json': json(runOf('2026-12-20T10:00:00Z', E)),
    'evals/review/20261220T110000Z/results.json': json(runOf('2026-12-20T11:00:00Z', E)),
  });
  assert.equal(trend(remote, '--save').status, 0);
  assert.equal(rowsIn(pageOn(remote)), 2);
  seed(remote, { 'evals/review/20261220T100000Z/results.json': '{ "schema": 2 }\n' });
  const before = commits(remote);
  const r = trend(remote, '--save');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /would show 1 run\(s\), the page on qa-logs shows 2; nothing saved/);
  assert.equal(commits(remote), before);
  const shown = trend(remote);
  assert.match(shown.stdout, /^- `evals\/review\/20261220T100000Z\/results\.json`$/m);
  assert.equal(trend(remote, '--check').status, 1);
});

test('a usage error exits 2', () => {
  assert.equal(trend(bare('usage'), '--sav').status, 2);
  assert.equal(trend(bare('usage2'), '--check', '--save').status, 2);
});

rmSync(scratch, { recursive: true, force: true });
console.log(`eval-trend: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
