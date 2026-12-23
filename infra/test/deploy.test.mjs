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
const PUBLISHED_FILE = 'apps/api/src/modules/config/config.test.ts';
const SECRETS = ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY'];
const published = /JWT_SECRET: '([^']+)'/.exec(
  readFileSync(join(repo, PUBLISHED_FILE), 'utf8'),
)?.[1];
const random = () => randomBytes(32).toString('hex');
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function checkout({ tracked = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-test-'));
  made.push(dir);
  mkdirSync(join(dir, 'scripts'));
  cpSync(join(repo, 'infra/deploy.sh'), join(dir, 'infra/deploy.sh'));
  cpSync(join(repo, PUBLISHED_FILE), join(dir, PUBLISHED_FILE));
  writeFileSync(join(dir, 'scripts/docker.sh'), '#!/bin/sh\necho "$*" >> "$0.calls"\nexit 1\n', {
    mode: 0o755,
  });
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
    env: { ...env, ...extraEnv },
  });
  return { ...run, dockerCalled: existsSync(join(dir, 'scripts/docker.sh.calls')) };
}

const envWith = (overrides) =>
  SECRETS.map((name) => `${name}=${overrides[name] ?? random()}`).join('\n') + '\n';

describe('infra/deploy.sh refuses a secret the repository publishes', () => {
  it(`reads the published JWT_SECRET from ${PUBLISHED_FILE}`, () => {
    assert.ok(published && published.length >= 32);
  });

  for (const name of SECRETS) {
    it(`refuses ${name} set to a published value, names it, never prints it, starts nothing`, () => {
      const run = deploy(checkout(), envWith({ [name]: published }));
      assert.equal(run.status, 1);
      assert.match(run.stderr, new RegExp(`^deploy: ${name} is a value published`, 'm'));
      assert.ok(!run.stderr.includes(published) && !run.stdout.includes(published));
      assert.equal(run.dockerCalled, false);
    });
  }

  for (const [form, line] of [
    ['double quotes', `JWT_SECRET="${published}"`],
    ['single quotes', `JWT_SECRET='${published}'`],
    ['export and an inline comment', `export JWT_SECRET=${published}  # from the test file`],
  ]) {
    it(`refuses the published value written with ${form}`, () => {
      const run = deploy(checkout(), `${envWith({})}${line}\n`);
      assert.equal(run.status, 1);
      assert.match(run.stderr, /^deploy: JWT_SECRET is a value published/m);
      assert.equal(run.dockerCalled, false);
    });
  }

  it('refuses the published value exported in the environment over a random one in .env', () => {
    const run = deploy(checkout(), envWith({}), { JWT_SECRET: published });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^deploy: JWT_SECRET is a value published/m);
    assert.equal(run.dockerCalled, false);
  });

  it('refuses when it cannot search the tracked files', () => {
    const run = deploy(checkout({ tracked: false }), envWith({}));
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^deploy: cannot search the tracked files/m);
    assert.equal(run.dockerCalled, false);
  });

  it('accepts random secrets and goes on to Docker', () => {
    const run = deploy(checkout(), envWith({}));
    assert.doesNotMatch(run.stderr, /published|cannot search/);
    assert.equal(run.dockerCalled, true);
  });
});
