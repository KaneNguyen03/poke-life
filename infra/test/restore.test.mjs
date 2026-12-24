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
printf '%s\\n' "\${*:6}" >> "$0.calls"
case "\${*:6}" in
  "ps --status running --services") printf '%s\\n' \${STAND_IN_RUNNING-db} ;;
  *"FROM pg_database"*) echo "\${STAND_IN_EXISTS:-0}" ;;
  *"FROM pg_tables"*) echo "\${STAND_IN_TABLES:-0}" ;;
  *pg_restore*) cat > "$0.restored" ;;
esac
[[ "\${*:6}" =~ DROP\\ DATABASE|CREATE\\ DATABASE|pg_restore ]] && echo "stand-in wrote"
exit 0
`;

function restore(args, { current = 'v1.4.0', ...standIn } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'restore-test-'));
  made.push(dir);
  mkdirSync(join(dir, 'infra'));
  mkdirSync(join(dir, 'scripts'));
  cpSync(join(repo, 'infra/restore.sh'), join(dir, 'infra/restore.sh'));
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  if (current) writeFileSync(join(dir, 'infra/.current'), `${current}\n`);
  writeFileSync(join(dir, 'poke.dump'), 'PGDMP dump bytes');
  const run = spawnSync('bash', [join(dir, 'infra/restore.sh'), ...args, join(dir, 'poke.dump')], {
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      ...Object.fromEntries(
        Object.entries(standIn).map(([name, value]) => [`STAND_IN_${name.toUpperCase()}`, value]),
      ),
    },
  });
  const calls = existsSync(join(dir, 'scripts/docker.sh.calls'))
    ? readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8').trim().split('\n')
    : [];
  const restored = join(dir, 'scripts/docker.sh.restored');
  return {
    ...run,
    stdout: run.stdout.replaceAll(dir, '<checkout>'),
    calls,
    writes: calls.filter((call) => /DROP DATABASE|CREATE DATABASE|pg_restore/.test(call)),
    restored: existsSync(restored) ? readFileSync(restored, 'utf8') : null,
  };
}

describe('infra/restore.sh', () => {
  it('refuses a database that holds data unless --force is passed, and writes nothing', () => {
    const run = restore([], { exists: '1', tables: '12' });
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /^restore: database poke_restore holds 12 tables; pass --force to replace it$/m,
    );
    assert.deepEqual(run.writes, []);
    assert.equal(run.restored, null);
  });

  it('with --force, drops that database, creates it again and restores the dump into it', () => {
    const run = restore(['--force'], { exists: '1', tables: '12' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(
      run.writes.map((call) => /DROP .*|CREATE .*|pg_restore .*/.exec(call)?.[0]),
      [
        'DROP DATABASE "poke_restore" WITH (FORCE)',
        'CREATE DATABASE "poke_restore"',
        'pg_restore -U poke -d poke_restore --no-owner --exit-on-error',
      ],
    );
    assert.equal(run.restored, 'PGDMP dump bytes');
  });

  it('says which database of which project it is about to write, before it writes', () => {
    const run = restore([]);
    assert.equal(run.status, 0, run.stderr);
    assert.match(
      run.stdout,
      /^restore: about to write <checkout>\/poke\.dump into database poke_restore of compose project poke-life\nstand-in wrote\n/,
    );
    assert.equal(run.writes.length, 2);
  });

  it('writes a scratch database by default, never the production one', () => {
    const run = restore([], { exists: '0' });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.writes.every((call) => call.includes('poke_restore')));
    assert.ok(!run.calls.some((call) => / -d poke( |$)|"poke"/.test(call)));
  });

  it('restores into an existing database with no tables without dropping it', () => {
    const run = restore(['--database', 'poke_scratch'], { exists: '1', tables: '0' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(run.writes.length, 1);
    assert.match(run.writes[0], /^exec -T db pg_restore -U poke -d poke_scratch /);
  });

  it('refuses the production database while the API runs on it, even with --force', () => {
    const run = restore(['--force', '--database', 'poke'], {
      running: 'api db',
      exists: '1',
      tables: '12',
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^restore: the API is running on poke; stop it first: /m);
    assert.deepEqual(run.writes, []);
  });

  it('acts on the rehearsal project when infra/.current names a local-* tag', () => {
    const run = restore([], { current: 'local-good' });
    assert.match(run.stdout, /of compose project poke-life-rehearsal\n/);
  });

  it('refuses with no deployed tag, a bad database name or a dump it cannot read', () => {
    assert.match(restore([], { current: '' }).stderr, /infra\/\.current names no deployed tag/);
    const bad = restore(['--database', 'poke; DROP']);
    assert.equal(bad.status, 1);
    assert.deepEqual(bad.calls, []);
    const missing = spawnSync('bash', [join(repo, 'infra/restore.sh'), '/nonexistent/poke.dump'], {
      encoding: 'utf8',
    });
    assert.match(missing.stderr, /^restore: cannot read \/nonexistent\/poke\.dump$/m);
  });
});
