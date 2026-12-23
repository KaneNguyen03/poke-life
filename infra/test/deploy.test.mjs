import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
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
  [[ -n \${REAL_DOCKER-} ]] && exec "$REAL_DOCKER" "$@"
  exit 0
fi
cat >/dev/null
exit 1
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

function deploy(dir, envFile, extraEnv = {}) {
  writeFileSync(join(dir, 'infra/.env'), envFile);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !SECRETS.includes(name)),
  );
  const run = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-secret-test'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...env, REAL_DOCKER, ...extraEnv },
  });
  const callsFile = join(dir, 'scripts/docker.sh.calls');
  const calls = existsSync(callsFile) ? readFileSync(callsFile, 'utf8').trim().split('\n') : [];
  return {
    ...run,
    calls,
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
