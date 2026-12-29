import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sessionProblems } from './score.mjs';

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

const URL_VALUE = 'https://made-up-endpoint.invalid:8443/v1';
const HOST_PORT = 'made-up-endpoint.invalid:8443';
const HOST = 'made-up-endpoint.invalid';
const TOKEN = 'made-up-token-0123456789abcdef';
const IPV4 = '203.0.113.7';
const IPV6 = '2001:db8::7';
const SECRETS = [URL_VALUE, HOST_PORT, HOST, TOKEN, IPV4, IPV6];
const ID = 'rv-fixture';

const git = (dir, ...args) =>
  execFileSync(
    'git',
    ['-C', dir, '-c', 'user.name=run-case-test', '-c', 'user.email=run-case-test@invalid', ...args],
    { encoding: 'utf8', stdio: 'pipe' },
  ).trim();
const scratch = mkdtempSync(join(tmpdir(), 'run-case-test-'));
const tree = join(scratch, 'tree');
for (const p of [
  'evals/review/run-case.sh',
  'evals/review/prompt.md',
  '.claude/skills/review-pr/SKILL.md',
  'scripts/qa/review-verdict.mjs',
  'scripts/qa/review-verdict.schema.json',
  'scripts/qa/qa-log.mjs',
  'scripts/docker.sh',
  'scripts/dev-env.mjs',
])
  cpSync(join(ROOT, p), join(tree, p));
writeFileSync(join(tree, 'app.txt'), 'one\n');
git(tree, 'init', '-q');
git(tree, 'add', '-A');
git(tree, 'commit', '-qm', 'base');
const base = git(tree, 'rev-parse', 'HEAD');
writeFileSync(join(tree, 'app.txt'), 'one\ntwo\n');
git(tree, 'commit', '-qam', 'head');
const head = git(tree, 'rev-parse', 'HEAD');
writeFileSync(join(tree, 'app.txt'), 'one\ntwo\nthree\n');
const patch = git(tree, 'diff');
git(tree, 'checkout', '-q', '--', 'app.txt');
mkdirSync(join(tree, 'evals/review/cases', ID), { recursive: true });
writeFileSync(join(tree, 'evals/review/cases', ID, 'defect.patch'), `${patch}\n`);
writeFileSync(
  join(tree, 'evals/review/cases', ID, 'case.json'),
  JSON.stringify({
    id: ID,
    base,
    head,
    message: 'fix(app): add three',
    title: 'fix(app): add three',
    body: 'A fixture.',
    max_turns: 3,
    timeout_seconds: 60,
  }),
);

const bin = join(scratch, 'bin');
mkdirSync(bin);
const script = (name, text) => {
  writeFileSync(join(bin, name), text);
  chmodSync(join(bin, name), 0o755);
};
script('claude', '#!/bin/sh\necho "0.0.0 (stub)"\n');
script(
  'getent',
  `#!/bin/sh\n[ "$1 $2" = "ahosts ${HOST}" ] || exec ${execFileSync('sh', ['-c', 'command -v getent'], { encoding: 'utf8' }).trim()} "$@"\nprintf '%s STREAM ${HOST}\\n%s DGRAM\\n%s STREAM\\n' ${IPV4} ${IPV4} ${IPV6}\n`,
);
script(
  'docker',
  `#!/usr/bin/env bash
base=""; prev=""
for a in "$@"; do [ "$prev" = -v ] && [[ "$a" == *:/eval ]] && base="\${a%:/eval}"; prev="$a"; done
printf '{"type":"system","subtype":"init","note":"calling %s with %s"}\\n' "$ANTHROPIC_BASE_URL" "$ANTHROPIC_AUTH_TOKEN"
echo "Error: connect ECONNREFUSED ${IPV4}:8443, then [${IPV6}]:8443, host ${HOST_PORT}" >&2
printf 'Independent QA review: %s was down\\n' "${HOST}" > "$base/out/review.md"
case "\${STUB_MODE:-}" in
  unreadable) chmod 000 "$base/out/review.md" ;;
  signal) ls -A "$STUB_TMP" > "$STUB_MARK.started"; kill -TERM "$STUB_RUNNER"; sleep 4 ;;
esac
printf '{"type":"result","subtype":"%s","is_error":false,"total_cost_usd":0.5}\\n' "\${STUB_SUBTYPE:-success}"
: > "\${STUB_MARK:-/dev/null}"
exit "\${STUB_EXIT:-0}"
`,
);

const env = (more = {}) => ({
  ...process.env,
  PATH: `${bin}:${process.env.PATH}`,
  ANTHROPIC_BASE_URL: URL_VALUE,
  ANTHROPIC_AUTH_TOKEN: TOKEN,
  ANTHROPIC_API_KEY: '',
  GH_TOKEN: '',
  GITHUB_TOKEN: '',
  ...more,
});
let stores = 0;
const runCase = (more = {}, opts = {}) => {
  const store = join(scratch, `store-${++stores}`);
  const r = spawnSync(join(tree, 'evals/review/run-case.sh'), [ID, store], {
    encoding: 'utf8',
    env: env(more),
    ...opts,
  });
  return { ...r, store, dest: join(store, ID) };
};
const filesUnder = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter((e) => e.isFile())
        .map((e) => join(e.parentPath, e.name))
    : [];
const leaks = (dir) =>
  filesUnder(dir).filter((f) => {
    try {
      const text = readFileSync(f, 'utf8');
      return SECRETS.some((v) => text.includes(v));
    } catch {
      return true;
    }
  });

test('a clean session: one case folder, every value and resolved address replaced, none printed', () => {
  const r = runCase();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(readdirSync(r.store), [ID]);
  assert.deepEqual(readdirSync(r.dest).sort(), [
    'cost.txt',
    'meta.json',
    'prompt.txt',
    'review.md',
    'seconds.txt',
    'stderr.txt',
    'transcript.jsonl',
  ]);
  assert.deepEqual(leaks(r.store), []);
  assert.match(
    readFileSync(join(r.dest, 'stderr.txt'), 'utf8'),
    /<model endpoint>:8443, then \[<model endpoint>\]:8443/,
  );
  for (const v of SECRETS)
    assert.ok(!(r.stdout + r.stderr).includes(v), 'the runner printed a value');
  const meta = JSON.parse(readFileSync(join(r.dest, 'meta.json'), 'utf8'));
  assert.equal(meta.probe, false);
  assert.equal(meta.model, 'claude-opus-5-5');
  const blob = (p) => git(tree, 'hash-object', '--no-filters', '--', join(tree, p));
  const subject = {
    model: 'claude-opus-5-5',
    skill: blob('.claude/skills/review-pr/SKILL.md'),
    prompt: blob('evals/review/prompt.md'),
    runner: blob('evals/review/run-case.sh'),
    cases: {
      [`${ID}/case.json`]: blob(`evals/review/cases/${ID}/case.json`),
      [`${ID}/defect.patch`]: blob(`evals/review/cases/${ID}/defect.patch`),
    },
  };
  assert.deepEqual(sessionProblems(r.store, [ID], subject), []);
  assert.deepEqual(sessionProblems(r.store, [ID], { ...subject, model: 'other' }), [
    `${ID}: model`,
  ]);
});

test('S1: a step that fails after the session leaves nothing unredacted in the store', () => {
  const r = runCase({ STUB_MODE: 'unreadable' });
  assert.notEqual(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(leaks(r.store), []);
  assert.deepEqual(existsSync(r.store) ? readdirSync(r.store) : [], []);
});

test('S1: a signal during the session leaves nothing unredacted in the store', () => {
  const mark = join(scratch, 'signal-mark');
  const tmp = join(scratch, 'signal-tmp');
  mkdirSync(tmp);
  const store = join(scratch, `store-${++stores}`);
  const limit = 120;
  const r = spawnSync(
    'sh',
    [
      '-c',
      'STUB_RUNNER=$$; export STUB_RUNNER; exec "$0" "$@"',
      join(tree, 'evals/review/run-case.sh'),
      ID,
      store,
    ],
    {
      encoding: 'utf8',
      env: env({ STUB_MODE: 'signal', STUB_MARK: mark, STUB_TMP: tmp, TMPDIR: tmp }),
      timeout: limit * 1000,
      killSignal: 'SIGKILL',
    },
  );
  const out = `status ${r.status}, signal ${r.signal}\n${r.stdout}${r.stderr}`;
  assert.ok(
    existsSync(`${mark}.started`),
    `no stub session had left its start mark when the run of run-case.sh ended (this test stops a run after ${limit} s with SIGKILL): ${out}`,
  );
  assert.ok(
    existsSync(mark),
    `run-case.sh returned before the stub session ended: it did not wait for the session: ${out}`,
  );
  assert.equal(
    r.status,
    143,
    `the signal did not end run-case.sh with 143 after the session: ${out}`,
  );
  assert.deepEqual(leaks(store), []);
  assert.deepEqual(existsSync(store) ? readdirSync(store) : [], []);
  const made = readFileSync(`${mark}.started`, 'utf8').split('\n').filter(Boolean);
  assert.equal(
    made.length,
    2,
    `run-case.sh did not have its two temporary folders in TMPDIR when the signal came, but [${made}]: ${out}`,
  );
  const left = readdirSync(tmp);
  assert.equal(
    left.length,
    0,
    `run-case.sh left [${left}] in TMPDIR after the signal; it had made [${made}]: ${out}`,
  );
});

test('a session out of turns, or one that exits non-zero, leaves exit.txt', () => {
  const turns = runCase({ STUB_SUBTYPE: 'error_max_turns' });
  assert.equal(turns.status, 0, turns.stdout + turns.stderr);
  assert.equal(readFileSync(join(turns.dest, 'exit.txt'), 'utf8'), 'result error_max_turns\n');
  const killed = runCase({ STUB_EXIT: '124' });
  assert.equal(readFileSync(join(killed.dest, 'exit.txt'), 'utf8'), 'exit 124\n');
  assert.deepEqual(leaks(turns.store), []);
});

test('a case folder that exists, or a case that does not, exits 2', () => {
  const first = runCase();
  const again = spawnSync(join(tree, 'evals/review/run-case.sh'), [ID, first.store], {
    encoding: 'utf8',
    env: env(),
  });
  assert.equal(again.status, 2, again.stdout + again.stderr);
  const none = spawnSync(join(tree, 'evals/review/run-case.sh'), ['rv-none', first.store], {
    encoding: 'utf8',
    env: env(),
  });
  assert.equal(none.status, 2, none.stdout + none.stderr);
});

test('an endpoint whose host resolves to nothing stops the runner with exit 2, before anything runs', () => {
  const r = runCase({ ANTHROPIC_BASE_URL: 'https://not-resolved.invalid:8443/v1' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /resolves to no address/);
  assert.ok(!(r.stdout + r.stderr).includes('not-resolved.invalid'), 'the runner printed the host');
  assert.ok(!existsSync(r.store), 'the runner wrote a store');
});

if (!process.env.KEEP_SCRATCH) rmSync(scratch, { recursive: true, force: true });
else console.log(scratch);
console.log(`run-case: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
