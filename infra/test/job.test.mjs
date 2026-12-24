import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const STAND_IN = `#!/usr/bin/env bash
if [[ "\${*: -1}" == "--environment" ]]; then
  [[ -n \${STAND_IN_NO_EMAIL-} ]] || printf 'JWT_SECRET=not-for-the-job\\nADMIN_EMAIL=owner@example.com\\n'
  exit 0
fi
if [[ "\${*:6}" == "exec -T db pg_isready -U poke -q" ]]; then
  down=$(cat "$0.down" 2>/dev/null || echo "\${STAND_IN_DB_DOWN:-0}")
  echo $((down - 1)) > "$0.down"
  ((down <= 0)) || exit 2
  exit 0
fi
{
  printf 'args=%s\\n' "\${*:6}"
  printf 'project=%s\\n' "$3"
  for name in API_TAG SEED_PROFILE SEED_NOW ADMIN_EMAIL ADMIN_PASSWORD; do
    if [[ -v $name ]]; then printf '%s=%s\\n' "$name" "\${!name}"; else printf '%s unset\\n' "$name"; fi
  done
  echo ---
} >> "$0.calls"
`;

function job(argument, { current = 'v2.0.0', env = {}, noEmail = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'job-test-'));
  made.push(dir);
  mkdirSync(join(dir, 'infra/systemd'), { recursive: true });
  mkdirSync(join(dir, 'scripts'));
  cpSync(join(repo, 'infra/systemd/poke-life-job.sh'), join(dir, 'infra/systemd/poke-life-job.sh'));
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  if (current) writeFileSync(join(dir, 'infra/.current'), `${current}\n`);
  const run = spawnSync(
    'bash',
    [join(dir, 'infra/systemd/poke-life-job.sh'), ...(argument ? [argument] : [])],
    {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, ...(noEmail ? { STAND_IN_NO_EMAIL: '1' } : {}), ...env },
    },
  );
  const calls = existsSync(join(dir, 'scripts/docker.sh.calls'))
    ? readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8')
        .split('---\n')
        .filter(Boolean)
        .map((call) => call.trim().split('\n'))
    : [];
  return { ...run, calls };
}

const RESET =
  'run --rm --no-deps -e SEED_PROFILE -e ADMIN_EMAIL -e ADMIN_PASSWORD api node --conditions=@poke-life/source --disable-warning=DEP0205 --import @swc-node/register/esm-register prisma/seed.ts';

describe('infra/systemd/poke-life-job.sh', () => {
  it('reset runs the prod seed in the deployed image, with the admin email of infra/.env and no SEED_NOW', () => {
    const run = job('reset');
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.calls.length, 1);
    const [call] = run.calls;
    assert.deepEqual(call.slice(0, 6), [
      `args=${RESET}`,
      'project=poke-life',
      'API_TAG=v2.0.0',
      'SEED_PROFILE=prod',
      'SEED_NOW unset',
      'ADMIN_EMAIL=owner@example.com',
    ]);
    assert.match(call[6] ?? '', /^ADMIN_PASSWORD=[0-9a-f]{64}$/);
  });

  it('reset passes SEED_NOW through to the seed when it is set', () => {
    const run = job('reset', { env: { SEED_NOW: '2027-02-02T02:00:00Z' } });
    assert.equal(run.status, 0, run.stderr);
    const [call] = run.calls;
    assert.equal(
      call[0],
      `args=${RESET.replace('-e ADMIN_PASSWORD', '-e ADMIN_PASSWORD -e SEED_NOW')}`,
    );
    assert.equal(call[4], 'SEED_NOW=2027-02-02T02:00:00Z');
    assert.equal(call[3], 'SEED_PROFILE=prod');
  });

  it("reset uses the admin password of the caller's environment when there is one", () => {
    const run = job('reset', { env: { ADMIN_PASSWORD: 'kane-typed-this-one' } });
    assert.equal(run.calls[0]?.[6], 'ADMIN_PASSWORD=kane-typed-this-one');
  });

  it('cleanup runs the cleanup command in the deployed image, and a local-* tag acts on the rehearsal', () => {
    const run = job('cleanup', { current: 'local-good' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(run.calls[0]?.slice(0, 4), [
      'args=run --rm --no-deps api node dist/modules/demo/cleanup.command.js',
      'project=poke-life-rehearsal',
      'API_TAG=local-good',
      'SEED_PROFILE unset',
    ]);
  });

  it('refuses with no ADMIN_EMAIL, no deployed tag, or no job named', () => {
    const noEmail = job('reset', { noEmail: true });
    assert.equal(noEmail.status, 1);
    assert.match(noEmail.stderr, /^poke-life-job: infra\/\.env sets no ADMIN_EMAIL$/m);
    assert.deepEqual(noEmail.calls, []);
    assert.match(job('reset', { current: '' }).stderr, /infra\/\.current names no deployed tag/);
    const none = job(undefined);
    assert.equal(none.status, 1);
    assert.match(none.stderr, /usage: infra\/systemd\/poke-life-job\.sh cleanup\|reset/);
  });

  for (const name of ['cleanup', 'reset'])
    it(`${name} waits for the database to answer before it runs, as after a boot`, () => {
      const started = Date.now();
      const run = job(name, { env: { STAND_IN_DB_DOWN: '1' } });
      assert.equal(run.status, 0, run.stderr);
      assert.ok(Date.now() - started >= 5000);
      assert.equal(run.calls.length, 1);
    });
});

describe('infra/systemd units', () => {
  it('give each job the time limit the runbook names: 5 minutes for the cleanup, 15 for the reset, 35 for the backup', () => {
    for (const [unit, limit] of [
      ['poke-life-cleanup.service', '5min'],
      ['poke-life-reset.service', '15min'],
      ['poke-life-backup.service', '35min'],
    ])
      assert.match(
        readFileSync(join(repo, 'infra/systemd', unit), 'utf8'),
        new RegExp(`^TimeoutStartSec=${limit}$`, 'm'),
        unit,
      );
  });
});
