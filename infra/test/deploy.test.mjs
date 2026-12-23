import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const repo = resolve(import.meta.dirname, '../..');
const REAL_DOCKER = join(repo, 'scripts/docker.sh');
const PUBLISHED_FILE = 'apps/api/src/modules/config/config.test.ts';
const SECRETS = ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY'];
const published = /JWT_SECRET: '([^']+)'/.exec(
  readFileSync(join(repo, PUBLISHED_FILE), 'utf8'),
)?.[1];
const random = () => randomBytes(32).toString('hex');
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const STAND_IN = `#!/usr/bin/env bash
printf '%s %s\\n' "\${API_TAG:--}" "$*" >> "$0.calls"
if [[ $* == *" config --environment" ]]; then
  if [[ -n \${STAND_IN_CONFIG_ERROR-} ]]; then
    cat >/dev/null
    printf '%s\\n' "$STAND_IN_CONFIG_ERROR" >&2
    exit 1
  fi
  [[ -n \${REAL_DOCKER-} ]] && exec "$REAL_DOCKER" "$@"
  exit 0
fi
call="$6:\${*: -1}@\${API_TAG:--}"
[[ " \${STAND_IN_HANG-} " == *" $call "* ]] && exec sleep 60
if [[ " \${STAND_IN_FAIL-} " == *" $call "* ]]; then
  cat >/dev/null
  exit 1
fi
exit 0
`;

function checkout({ tracked = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-test-'));
  made.push(dir);
  for (const file of [
    'infra/deploy.sh',
    'infra/compose.prod.yml',
    'infra/cloudflared/config.yml',
    PUBLISHED_FILE,
  ])
    cpSync(join(repo, file), join(dir, file));
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  if (tracked) {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    execFileSync('git', ['add', '.'], { cwd: dir });
  }
  return dir;
}

const environment = (extraEnv) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !SECRETS.includes(name))),
  REAL_DOCKER,
  ...extraEnv,
});

function callsOf(dir) {
  const file = join(dir, 'scripts/docker.sh.calls');
  return existsSync(file)
    ? readFileSync(file, 'utf8')
        .trim()
        .split('\n')
        .map((call) => call.replaceAll(dir, '<checkout>'))
    : [];
}

const currentOf = (dir) =>
  existsSync(join(dir, 'infra/.current'))
    ? readFileSync(join(dir, 'infra/.current'), 'utf8')
    : null;

function deploy(dir, envFile, extraEnv = {}, { tag = 'local-secret-test', previous } = {}) {
  writeFileSync(join(dir, 'infra/.env'), envFile);
  if (previous) writeFileSync(join(dir, 'infra/.current'), `${previous}\n`);
  const run = spawnSync('bash', [join(dir, 'infra/deploy.sh'), tag], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: environment(extraEnv),
  });
  const calls = callsOf(dir);
  return {
    ...run,
    calls,
    current: currentOf(dir),
    startedSomething: calls.some((c) => !c.endsWith(' config --environment')),
  };
}

const envWith = (overrides) =>
  SECRETS.map((name) => `${name}=${overrides[name] ?? random()}`).join('\n') + '\n';

function assertRefused(run, name) {
  assert.equal(run.status, 1);
  assert.match(run.stderr, new RegExp(`^deploy: ${name} is a value published`, 'm'));
  assert.ok(!run.stderr.includes(published) && !run.stdout.includes(published));
  assert.equal(run.startedSomething, false);
}

describe('infra/deploy.sh refuses a secret the repository publishes', () => {
  it(`reads the published JWT_SECRET from ${PUBLISHED_FILE}`, () => {
    assert.ok(published && published.length >= 32);
  });

  for (const name of SECRETS) {
    it(`refuses ${name} set to a published value, names it, never prints it, starts nothing`, () => {
      assertRefused(deploy(checkout(), envWith({ [name]: published })), name);
    });
  }

  const half = published.length / 2;
  for (const [form, lines] of [
    ['double quotes', `JWT_SECRET="${published}"`],
    ['single quotes', `JWT_SECRET='${published}'`],
    ['export and an inline comment', `export JWT_SECRET=${published}  # from the test file`],
    ['a colon, as YAML writes it', `JWT_SECRET: ${published}`],
    ['double quotes and an inline comment', `JWT_SECRET="${published}" # note`],
    [
      'two variables put together',
      `A1=${published.slice(0, half)}\nA2=${published.slice(half)}\nJWT_SECRET=\${A1}\${A2}`,
    ],
  ]) {
    it(`refuses the published value written with ${form}, as compose reads it`, () => {
      assertRefused(deploy(checkout(), `${envWith({})}${lines}\n`), 'JWT_SECRET');
    });
  }

  it('refuses the published value exported in the environment over a random one in .env', () => {
    assertRefused(deploy(checkout(), envWith({}), { JWT_SECRET: published }), 'JWT_SECRET');
  });

  it('refuses when it cannot search the tracked files', () => {
    const run = deploy(checkout({ tracked: false }), envWith({}));
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^deploy: cannot search the tracked files/m);
    assert.equal(run.startedSomething, false);
  });

  it('refuses when compose cannot resolve the values', () => {
    const run = deploy(checkout(), envWith({}), { REAL_DOCKER: 'false' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^deploy: compose cannot resolve/m);
    assert.equal(run.startedSomething, false);
  });

  it('keeps the error of compose, which can quote a value, off the output', () => {
    const dir = checkout();
    const run = deploy(dir, `${envWith({})}JWT_SECRET="${published}\n`, {
      STAND_IN_CONFIG_ERROR: `failed to read ${dir}/infra/.env: line 5: unterminated quoted value "${published}`,
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^deploy: compose cannot resolve/m);
    const output = run.stdout + run.stderr;
    for (let at = 0; at + 8 <= published.length; at++)
      assert.ok(
        !output.includes(published.slice(at, at + 8)),
        `output holds "${published.slice(at, at + 8)}"`,
      );
    assert.equal(run.startedSomething, false);
  });

  it('accepts random secrets and an empty ANTHROPIC_API_KEY, and goes on to Docker', () => {
    const run = deploy(checkout(), envWith({ ANTHROPIC_API_KEY: '' }));
    assert.doesNotMatch(run.stderr, /published|cannot search|cannot resolve/);
    assert.equal(run.startedSomething, true);
  });

  it('matches a value as text, not as a pattern', () => {
    const run = deploy(checkout(), envWith({ JWT_SECRET: '.*.*.*.*' }));
    assert.doesNotMatch(run.stderr, /published/);
    assert.equal(run.startedSomething, true);
  });
});

const LOCAL_API_WAIT = (tag) =>
  `${tag} compose -p poke-life-rehearsal -f <checkout>/infra/compose.prod.yml up -d --pull never --wait --wait-timeout 120 api`;

async function until(condition, ms = 20_000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (condition()) return true;
  return false;
}

describe('infra/deploy.sh rolls back when it is interrupted during the wait', () => {
  for (const signal of ['SIGHUP', 'SIGTERM', 'SIGINT']) {
    it(`restores the previous tag on ${signal} to its process group, and says so`, async () => {
      const dir = checkout();
      writeFileSync(join(dir, 'infra/.env'), envWith({}));
      writeFileSync(join(dir, 'infra/.current'), 'local-good\n');
      const child = spawn('bash', [join(dir, 'infra/deploy.sh'), 'local-bad'], {
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: environment({ STAND_IN_HANG: 'up:api@local-bad' }),
      });
      let stderr = '';
      child.stderr.on('data', (chunk) => (stderr += chunk));
      const exited = new Promise((done) => child.on('exit', (code) => done(code)));
      assert.ok(await until(() => callsOf(dir).includes(LOCAL_API_WAIT('local-bad'))));
      process.kill(-child.pid, signal);
      assert.equal(await exited, 1);
      assert.match(
        stderr,
        new RegExp(`^deploy: local-bad was interrupted by ${signal}; restoring local-good$`, 'm'),
      );
      assert.match(
        stderr,
        /^deploy: local-bad was interrupted by SIG[A-Z]+; local-good is restored and infra\/\.current still reads local-good$/m,
      );
      assert.equal(callsOf(dir).at(-1), LOCAL_API_WAIT('local-good'));
      assert.equal(currentOf(dir), 'local-good\n');
    });
  }

  it('restores the previous tag when the terminal of the shell that runs it hangs up', async () => {
    const dir = checkout();
    writeFileSync(join(dir, 'infra/.env'), envWith({}));
    writeFileSync(join(dir, 'infra/.current'), 'local-good\n');
    const terminal = spawn(
      'script',
      [
        '-qec',
        `bash --norc --noprofile -i -c 'bash ${join(dir, 'infra/deploy.sh')} local-bad; true'`,
        '/dev/null',
      ],
      { stdio: 'ignore', env: environment({ STAND_IN_HANG: 'up:api@local-bad' }) },
    );
    assert.ok(await until(() => callsOf(dir).includes(LOCAL_API_WAIT('local-bad'))));
    terminal.kill('SIGKILL');
    assert.ok(await until(() => callsOf(dir).at(-1) === LOCAL_API_WAIT('local-good')));
    assert.equal(currentOf(dir), 'local-good\n');
  });
});

const compose = (project) => `compose -p ${project} -f <checkout>/infra/compose.prod.yml`;
const REAL = compose('poke-life');
const LOCAL = compose('poke-life-rehearsal');

function ordered({ tag, previous, fail = '' }) {
  return deploy(
    checkout(),
    envWith({}),
    { REAL_DOCKER: '', STAND_IN_FAIL: fail },
    { tag, previous },
  );
}

describe('infra/deploy.sh runs a deploy and a rollback in order', () => {
  it('refuses first, then pulls, starts the database, migrates, starts the API and waits, then the tunnel', () => {
    const run = ordered({ tag: 'v1.2.3', previous: 'v1.2.2' });
    assert.equal(run.status, 0);
    assert.deepEqual(run.calls, [
      `- ${REAL} config --environment`,
      `v1.2.3 ${REAL} pull api`,
      `- ${REAL} up -d --pull missing --wait db`,
      `v1.2.3 ${REAL} run --rm --no-deps --pull missing api npx --no-install prisma migrate deploy`,
      `v1.2.3 ${REAL} up -d --pull missing --wait --wait-timeout 120 api`,
      `- ${REAL} up -d cloudflared`,
    ]);
    assert.equal(run.current, 'v1.2.3\n');
    assert.match(run.stdout, /^deploy: v1\.2\.3 is ready$/m);
  });

  it('rehearses a local-* tag under its own project, pulling nothing and leaving the tunnel off', () => {
    const run = ordered({ tag: 'local-good' });
    assert.equal(run.status, 0);
    assert.deepEqual(run.calls, [
      `- ${LOCAL} config --environment`,
      `- ${LOCAL} up -d --pull never --wait db`,
      `local-good ${LOCAL} run --rm --no-deps --pull never api npx --no-install prisma migrate deploy`,
      `local-good ${LOCAL} up -d --pull never --wait --wait-timeout 120 api`,
    ]);
    assert.equal(run.current, 'local-good\n');
  });

  it('restores the previous tag when the new one never becomes ready, and exits 1', () => {
    const run = ordered({ tag: 'local-bad', previous: 'local-good', fail: 'up:api@local-bad' });
    assert.equal(run.status, 1);
    assert.deepEqual(run.calls.slice(-2), [
      `local-bad ${LOCAL} up -d --pull never --wait --wait-timeout 120 api`,
      `local-good ${LOCAL} up -d --pull never --wait --wait-timeout 120 api`,
    ]);
    assert.equal(run.current, 'local-good\n');
    assert.match(run.stderr, /^deploy: local-bad did not become ready; restoring local-good$/m);
    assert.match(
      run.stderr,
      /^deploy: local-bad did not become ready; local-good is restored and infra\/\.current still reads local-good$/m,
    );
  });

  it('exits non-zero, and infra/.current keeps the previous tag, when the restore fails too', () => {
    const run = ordered({
      tag: 'local-bad',
      previous: 'local-good',
      fail: 'up:api@local-bad up:api@local-good',
    });
    assert.notEqual(run.status, 0);
    assert.equal(
      run.calls.at(-1),
      `local-good ${LOCAL} up -d --pull never --wait --wait-timeout 120 api`,
    );
    assert.equal(run.current, 'local-good\n');
  });

  it('restores nothing and writes nothing when the first deploy never becomes ready', () => {
    const run = ordered({ tag: 'local-bad', fail: 'up:api@local-bad' });
    assert.equal(run.status, 1);
    assert.equal(
      run.calls.at(-1),
      `local-bad ${LOCAL} up -d --pull never --wait --wait-timeout 120 api`,
    );
    assert.equal(run.current, null);
    assert.match(
      run.stderr,
      /^deploy: local-bad did not become ready, and infra\/\.current names no tag to restore$/m,
    );
  });

  for (const [step, call] of [
    ['the pull', 'pull:api@v1.2.3'],
    ['the migration', 'run:deploy@v1.2.3'],
  ])
    it(`stops at a failed ${step}, before the API restarts, and keeps infra/.current`, () => {
      const run = ordered({ tag: 'v1.2.3', previous: 'v1.2.2', fail: call });
      assert.notEqual(run.status, 0);
      assert.ok(!run.calls.some((c) => c.endsWith(' api') && c.includes(' up ')));
      assert.equal(run.current, 'v1.2.2\n');
    });
});
