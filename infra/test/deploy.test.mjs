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
if [[ " \${STAND_IN_SLOW-} " == *" $call "* ]]; then
  exec node -e "process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143)); require('node:fs').appendFileSync(process.argv[1], 'ready ' + process.argv[2] + '\\n'); setTimeout(() => { require('node:fs').appendFileSync(process.argv[1], 'done ' + process.argv[2] + '\\n'); process.exit(0); }, Number(process.env.STAND_IN_SLOW_MS || 1500));" "$0.calls" "$call"
fi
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
    assert.match(
      run.stderr,
      /^deploy: compose cannot resolve the values of infra\/\.env, so nothing is deployed; to see why, run scripts\/docker\.sh compose -p poke-life-rehearsal -f infra\/compose\.prod\.yml config --quiet in your own terminal, as its message can quote a value$/m,
    );
    assert.equal(run.startedSomething, false);
  });

  it('refuses ANTHROPIC_API_KEY set to a published value padded with spaces inside quotes, which the API trims', () => {
    assertRefused(
      deploy(
        checkout(),
        `${envWith({ ANTHROPIC_API_KEY: '' })}ANTHROPIC_API_KEY="  ${published}  "\n`,
      ),
      'ANTHROPIC_API_KEY',
    );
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

function interruptible(dir, tag, extraEnv, { intIgnored = false } = {}) {
  const command = intIgnored
    ? ['-c', `trap '' INT; exec bash ${join(dir, 'infra/deploy.sh')} ${tag}`]
    : [join(dir, 'infra/deploy.sh'), tag];
  const child = spawn('bash', command, {
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: environment({ REAL_DOCKER: '', ...extraEnv }),
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => (stdout += chunk));
  child.stderr.on('data', (chunk) => (stderr += chunk));
  const exited = new Promise((done) => child.on('exit', (code) => done({ code, stdout, stderr })));
  return { group: -child.pid, exited };
}

const REAL_CALL = (tag, args) =>
  `${tag} compose -p poke-life -f <checkout>/infra/compose.prod.yml ${args}`;

describe('infra/deploy.sh keeps a restore and the tunnel start out of the reach of further signals', () => {
  for (const second of ['SIGINT', 'SIGTERM']) {
    it(`finishes the restore when a second ${second} reaches its process group during it`, async () => {
      const dir = checkout();
      writeFileSync(join(dir, 'infra/.env'), envWith({}));
      writeFileSync(join(dir, 'infra/.current'), 'local-good\n');
      const run = interruptible(dir, 'local-bad', {
        STAND_IN_HANG: 'up:api@local-bad',
        STAND_IN_SLOW: 'up:api@local-good',
        STAND_IN_SLOW_MS: '2500',
      });
      assert.ok(await until(() => callsOf(dir).includes(LOCAL_API_WAIT('local-bad'))));
      process.kill(run.group, 'SIGINT');
      assert.ok(await until(() => callsOf(dir).includes('ready up:api@local-good')));
      process.kill(run.group, second);
      const { code, stderr } = await run.exited;
      assert.equal(code, 1);
      assert.ok(callsOf(dir).includes('done up:api@local-good'), callsOf(dir).join('\n'));
      assert.match(
        stderr,
        /^deploy: local-bad was interrupted by SIGINT; local-good is restored and infra\/\.current still reads local-good$/m,
      );
      assert.equal(currentOf(dir), 'local-good\n');
    });
  }

  for (const intIgnored of [false, true])
    it(`says a single SIGINT interrupted it when compose answers the signal itself and exits 130${intIgnored ? ', also when it started with SIGINT ignored, as a background job of a script does' : ''}`, async () => {
      const dir = checkout();
      writeFileSync(join(dir, 'infra/.env'), envWith({}));
      writeFileSync(join(dir, 'infra/.current'), 'local-good\n');
      const run = interruptible(
        dir,
        'local-bad',
        { STAND_IN_SLOW: 'up:api@local-bad', STAND_IN_SLOW_MS: '60000' },
        { intIgnored },
      );
      assert.ok(await until(() => callsOf(dir).includes('ready up:api@local-bad')));
      process.kill(run.group, 'SIGINT');
      const { code, stderr } = await run.exited;
      assert.equal(code, 1);
      assert.match(stderr, /^deploy: local-bad was interrupted by SIGINT; restoring local-good$/m);
      assert.equal(callsOf(dir).at(-1), LOCAL_API_WAIT('local-good'));
    });

  it('neither restores nor stops the tunnel start on a signal that lands after readiness', async () => {
    const dir = checkout();
    writeFileSync(join(dir, 'infra/.env'), envWith({}));
    writeFileSync(join(dir, 'infra/.current'), 'v9.9.8\n');
    const tunnel = REAL_CALL('-', 'up -d cloudflared');
    const run = interruptible(dir, 'v9.9.9', { STAND_IN_SLOW: 'up:cloudflared@-' });
    assert.ok(await until(() => callsOf(dir).includes('ready up:cloudflared@-')));
    assert.ok(callsOf(dir).includes(tunnel));
    process.kill(run.group, 'SIGINT');
    const { code, stdout } = await run.exited;
    assert.equal(code, 0);
    assert.match(stdout, /^deploy: v9\.9\.9 is ready$/m);
    assert.ok(callsOf(dir).includes('done up:cloudflared@-'));
    assert.ok(!callsOf(dir).some((call) => call.startsWith('v9.9.8 ')));
    assert.equal(currentOf(dir), 'v9.9.9\n');
  });

  for (const intIgnored of [false, true])
    it(`restores the previous tag, and says so, on a signal during the migration${intIgnored ? ', also when it started with SIGINT ignored' : ''}`, async () => {
      const dir = checkout();
      writeFileSync(join(dir, 'infra/.env'), envWith({}));
      writeFileSync(join(dir, 'infra/.current'), 'v9.9.8\n');
      const migrate = REAL_CALL(
        'v9.9.9',
        'run --rm --no-deps --pull missing api npx --no-install prisma migrate deploy',
      );
      const run = interruptible(
        dir,
        'v9.9.9',
        { STAND_IN_SLOW: 'run:deploy@v9.9.9', STAND_IN_SLOW_MS: '60000' },
        { intIgnored },
      );
      assert.ok(await until(() => callsOf(dir).includes('ready run:deploy@v9.9.9')));
      assert.ok(callsOf(dir).includes(migrate));
      process.kill(run.group, 'SIGINT');
      const { code, stderr } = await run.exited;
      assert.equal(code, 1);
      assert.match(stderr, /^deploy: v9\.9\.9 was interrupted by SIGINT; restoring v9\.9\.8$/m);
      assert.equal(
        callsOf(dir).at(-1),
        REAL_CALL('v9.9.8', 'up -d --pull missing --wait --wait-timeout 120 api'),
      );
      assert.equal(currentOf(dir), 'v9.9.8\n');
    });

  it('restores the previous tag, and says so, on SIGTERM during the migration', async () => {
    const dir = checkout();
    writeFileSync(join(dir, 'infra/.env'), envWith({}));
    writeFileSync(join(dir, 'infra/.current'), 'v9.9.8\n');
    const run = interruptible(dir, 'v9.9.9', {
      STAND_IN_SLOW: 'run:deploy@v9.9.9',
      STAND_IN_SLOW_MS: '60000',
    });
    assert.ok(await until(() => callsOf(dir).includes('ready run:deploy@v9.9.9')));
    process.kill(run.group, 'SIGTERM');
    const { code, stderr } = await run.exited;
    assert.equal(code, 1);
    assert.match(stderr, /^deploy: v9\.9\.9 was interrupted by SIGTERM; restoring v9\.9\.8$/m);
    assert.equal(
      callsOf(dir).at(-1),
      REAL_CALL('v9.9.8', 'up -d --pull missing --wait --wait-timeout 120 api'),
    );
    assert.equal(currentOf(dir), 'v9.9.8\n');
  });

  for (const [step, call] of [
    ['the pull', 'pull:api@v9.9.9'],
    ['the database start', 'up:db@-'],
  ])
    it(`names SIGINT during ${step}, and restores the previous tag, also when it started with SIGINT ignored`, async () => {
      const dir = checkout();
      writeFileSync(join(dir, 'infra/.env'), envWith({}));
      writeFileSync(join(dir, 'infra/.current'), 'v9.9.8\n');
      const run = interruptible(
        dir,
        'v9.9.9',
        { STAND_IN_SLOW: call, STAND_IN_SLOW_MS: '60000' },
        { intIgnored: true },
      );
      assert.ok(await until(() => callsOf(dir).includes(`ready ${call}`)));
      process.kill(run.group, 'SIGINT');
      const { code, stderr } = await run.exited;
      assert.equal(code, 1);
      assert.match(stderr, /^deploy: v9\.9\.9 was interrupted by SIGINT; restoring v9\.9\.8$/m);
      assert.ok(!callsOf(dir).some((c) => c.includes('prisma migrate deploy')));
      assert.equal(
        callsOf(dir).at(-1),
        REAL_CALL('v9.9.8', 'up -d --pull missing --wait --wait-timeout 120 api'),
      );
      assert.equal(currentOf(dir), 'v9.9.8\n');
    });
});

describe('infra/deploy.sh runs one at a time in a checkout', () => {
  it('refuses to start, and touches nothing, while another infra/deploy.sh runs in the same checkout', async () => {
    const dir = checkout();
    const holder = spawn('flock', [join(dir, 'infra'), 'sleep', '10'], {
      stdio: 'ignore',
    });
    try {
      await sleep(300);
      const run = deploy(dir, envWith({}));
      assert.equal(run.status, 1);
      assert.match(
        run.stderr,
        /^deploy: another infra\/deploy\.sh runs in this checkout; wait until it ends, then run this one again$/m,
      );
      assert.deepEqual(run.calls, []);
    } finally {
      holder.kill();
    }
  });
});

describe('the production stack keeps the tunnel address its own', () => {
  it('gives other containers addresses from 10.88.0.128/25 only, so none can take 10.88.0.10, and keeps the gateway at 10.88.0.1', () => {
    const config = JSON.parse(
      execFileSync(
        REAL_DOCKER,
        ['compose', '-f', join(repo, 'infra/compose.prod.yml'), 'config', '--format', 'json'],
        {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        },
      ),
    );
    assert.deepEqual(config.networks.default.ipam.config, [
      { subnet: '10.88.0.0/24', ip_range: '10.88.0.128/25', gateway: '10.88.0.1' },
    ]);
    assert.equal(config.services.cloudflared.networks.default.ipv4_address, '10.88.0.10');
  });

  it('keeps infra/.current out of git', () => {
    execFileSync('git', ['check-ignore', '-q', 'infra/.current'], { cwd: repo });
  });
});
