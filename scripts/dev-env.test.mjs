// Self-test of scripts/dev-env.mjs, run first by `npm test -w @poke-life/api` (the CI `unit` job).
// Each case copies the script into a temporary checkout with a fake scripts/docker.sh, so it needs
// no Docker and no database.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const repo = resolve(import.meta.dirname, '..');
const base = realpathSync(mkdtempSync(join(tmpdir(), 'dev-env-test-')));

// Answers `ps` and `volume ls` from FAKE_PS / FAKE_VOLUMES and logs every call to FAKE_LOG.
const FAKE_DOCKER = `#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(2);
appendFileSync(process.env.FAKE_LOG, JSON.stringify({ args, project: process.env.POKE_DB_PROJECT }) + '\\n');
if (args[0] === 'ps') process.stdout.write(process.env.FAKE_PS ?? '');
if (args[0] === 'volume') process.stdout.write(process.env.FAKE_VOLUMES ?? '');
`;

let n = 0;
function checkout(name = `c${n++}`) {
  const root = join(base, name);
  mkdirSync(join(root, 'scripts'), { recursive: true });
  mkdirSync(join(root, 'infra'));
  copyFileSync(join(repo, 'scripts/dev-env.mjs'), join(root, 'scripts/dev-env.mjs'));
  copyFileSync(join(repo, 'package.json'), join(root, 'package.json'));
  copyFileSync(join(repo, '.env.example'), join(root, '.env.example'));
  writeFileSync(join(root, 'scripts/docker.sh'), FAKE_DOCKER);
  writeFileSync(join(root, 'scripts/package.json'), '{"type":"commonjs"}');
  chmodSync(join(root, 'scripts/docker.sh'), 0o755);
  return realpathSync(root);
}

// The variables dev-env reads, removed so the host's own environment cannot leak in.
const OWN = ['POKE_DB_PROJECT', 'POKE_DB_VOLUME', 'POKE_DB_NAME', 'POKE_DB_PORT', 'DATABASE_URL'];
const clean = Object.fromEntries(
  Object.entries(process.env).filter(
    ([k]) => !OWN.includes(k) && !['PORT', 'POKE_WEB_PORT', 'COMPOSE_PROJECT_NAME'].includes(k),
  ),
);

function run(root, args, env = {}, command = process.execPath) {
  const log = join(root, 'docker.log');
  writeFileSync(log, '');
  const isNpm = command === 'npm';
  const out = spawnSync(command, isNpm ? args : [join(root, 'scripts/dev-env.mjs'), ...args], {
    cwd: root,
    env: { ...clean, FAKE_LOG: log, ...env },
    encoding: 'utf8',
  });
  const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  return { ...out, calls };
}

const values = (root, env) =>
  Object.fromEntries(
    run(root, [], env)
      .stdout.trim()
      .split('\n')
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );

function listen(port = 0) {
  return new Promise((done) => {
    // unref: a failed assertion before close() must not keep the test process alive.
    const server = createServer().listen({ port, host: '127.0.0.1' }, () => done(server));
    server.unref();
  });
}

after(() => spawnSync('rm', ['-rf', base]));

test('values are stable for one checkout and differ between checkouts', () => {
  const a = checkout('alpha');
  const offsetOf = (p) => createHash('sha256').update(p).digest().readUInt32BE(0) % 1000;
  let name = 'beta';
  while (offsetOf(join(base, name)) === offsetOf(a)) name += 'x';
  const b = checkout(name);
  const va = values(a);
  const vb = values(b);
  assert.deepEqual(values(a), va);
  const o = offsetOf(a);
  assert.equal(va.POKE_DB_PORT, String(20000 + o));
  assert.equal(va.PORT, String(21000 + o));
  assert.equal(va.POKE_WEB_PORT, String(22000 + o));
  for (const key of ['POKE_DB_PROJECT', 'POKE_DB_VOLUME', 'POKE_DB_NAME', 'POKE_DB_PORT', 'PORT'])
    assert.notEqual(va[key], vb[key], key);
  assert.equal(va.POKE_DB_VOLUME, `${va.POKE_DB_PROJECT}_pgdata`);
});

test('the project name is a valid compose name for any directory name', () => {
  for (const name of ["My Clone ñ $x 'q'", '___', '-lead', 'x'.repeat(60)]) {
    const v = values(checkout(name));
    assert.match(v.POKE_DB_PROJECT, /^poke-life-[a-z0-9-]{0,24}-[0-9a-f]{6}$/, name);
    assert.match(v.POKE_DB_PROJECT, /^[a-z0-9][a-z0-9_-]*$/, name);
    assert.match(v.POKE_DB_NAME, /^poke_[0-9a-f]{6}$/, name);
  }
});

test('DATABASE_URL follows the database port and name', () => {
  const root = checkout();
  const v = values(root);
  assert.equal(
    v.DATABASE_URL,
    `postgresql://poke:poke@127.0.0.1:${v.POKE_DB_PORT}/${v.POKE_DB_NAME}`,
  );
  assert.equal(
    values(root, { POKE_DB_PORT: '12345' }).DATABASE_URL.split('@')[1],
    `127.0.0.1:12345/${v.POKE_DB_NAME}`,
  );
});

test('an exported variable wins over each derived value', () => {
  const root = checkout();
  const set = {
    POKE_DB_PROJECT: 'p-x',
    POKE_DB_VOLUME: 'v-x',
    POKE_DB_NAME: 'n_x',
    POKE_DB_PORT: '1111',
    DATABASE_URL: 'postgresql://u:p@h:2222/d',
    PORT: '3333',
    POKE_WEB_PORT: '4444',
  };
  assert.deepEqual(values(root, set), set);
});

test('.env gets this checkout values, replacing stale ones and keeping the rest', () => {
  const root = checkout();
  writeFileSync(
    join(root, '.env'),
    'PORT=3000\nDATABASE_URL=postgresql://poke:poke@127.0.0.1:5432/poke\nJWT_SECRET=keep-me\n',
  );
  const v = values(root);
  run(root, ['--sync']);
  const text = readFileSync(join(root, '.env'), 'utf8');
  const lines = text.split('\n').filter((l) => /^[A-Z_]+=/.test(l));
  const env = Object.fromEntries(lines.map((l) => l.split(/=(.*)/s).slice(0, 2)));
  assert.equal(lines.length, Object.keys(env).length, 'no key twice');
  assert.equal(env.DATABASE_URL, v.DATABASE_URL);
  assert.equal(env.PORT, v.PORT);
  assert.equal(env.JWT_SECRET, 'keep-me');
  run(root, ['--sync']);
  assert.equal(readFileSync(join(root, '.env'), 'utf8'), text, 'a second run changes nothing');
});

test('a port in use stops the command and names the variable', async () => {
  const root = checkout();
  const server = await listen();
  const port = String(server.address().port);
  for (const name of ['PORT', 'POKE_WEB_PORT']) {
    const r = run(root, ['--free', name, process.execPath, '-e', 'console.log("ran")'], {
      [name]: port,
    });
    assert.equal(r.status, 1, name);
    assert.match(r.stderr, new RegExp(`port ${port} \\(${name}, set in your environment\\)`));
    assert.doesNotMatch(r.stdout, /ran/);
  }
  server.close();
});

test('a database port held by another checkout stops every command, not only db:up', async () => {
  const root = checkout();
  const server = await listen();
  const port = String(server.address().port);
  const other = `poke-life-other-abcdef\t/elsewhere\tpoke-life-other-abcdef-db-1\n`;
  for (const args of [
    ['--free', 'POKE_DB_PORT', process.execPath, '-e', 'console.log("ran")'],
    [process.execPath, '-e', 'console.log("ran")'],
  ]) {
    const r = run(root, args, { POKE_DB_PORT: port, FAKE_PS: other });
    assert.equal(r.status, 1, args.join(' '));
    assert.match(r.stderr, /POKE_DB_PORT.*held by container poke-life-other-abcdef-db-1/);
    assert.doesNotMatch(r.stdout, /ran/);
  }
  server.close();
});

test("this checkout's own database on the port is not a conflict", async () => {
  const root = checkout();
  const server = await listen();
  const port = String(server.address().port);
  const v = values(root, { POKE_DB_PORT: port });
  const own = `${v.POKE_DB_PROJECT}\t${root}\t${v.POKE_DB_PROJECT}-db-1\n`;
  const r = run(root, [process.execPath, '-e', 'console.log("ran")'], {
    POKE_DB_PORT: port,
    FAKE_PS: own,
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ran/);
  const publish = r.calls.find((c) => c.args[0] === 'ps');
  assert.ok(publish.args.includes(`publish=${port}`));
  server.close();
});

test('npm run db:destroy removes this checkout only, and refuses what another created', () => {
  const root = checkout();
  const v = values(root);
  const own = `${v.POKE_DB_PROJECT}\t${root}\tthing\n`;
  const ok = run(root, ['run', '-s', 'db:destroy'], { FAKE_PS: own, FAKE_VOLUMES: own }, 'npm');
  const down = ok.calls.filter((c) => c.args.includes('down'));
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(down.length, 1);
  assert.equal(down[0].project, v.POKE_DB_PROJECT);
  assert.ok(
    ok.calls.some((c) => c.args.includes(`label=com.docker.compose.project=${v.POKE_DB_PROJECT}`)),
  );

  const foreign = `${v.POKE_DB_PROJECT}\t/elsewhere\tits-db-1\n`;
  const no = run(root, ['run', '-s', 'db:destroy'], { FAKE_PS: foreign }, 'npm');
  assert.notEqual(no.status, 0);
  assert.match(no.stderr, /refusing to remove project.*\n {2}its-db-1 \(checkout: \/elsewhere\)/);
  assert.equal(no.calls.filter((c) => c.args.includes('down')).length, 0);
});

test('scripts/docker.sh gets values for the development compose file only', () => {
  const root = checkout();
  const v = values(root);
  const prod = run(root, ['--export', 'compose', '-f', 'infra/compose.prod.yml', 'config']);
  assert.equal(prod.stdout, '');
  const dev = run(root, ['--export', 'compose', '-f', 'infra/compose.dev.yml', 'up'], {
    COMPOSE_PROJECT_NAME: 'someone-else',
  });
  const exported = Object.fromEntries(
    dev.stdout
      .trim()
      .split('\n')
      .map((l) => /^export (\w+)='(.*)'$/.exec(l).slice(1)),
  );
  assert.deepEqual(Object.keys(exported).sort(), [
    'COMPOSE_PROJECT_NAME',
    'POKE_CHECKOUT',
    'POKE_DB_NAME',
    'POKE_DB_PORT',
    'POKE_DB_PROJECT',
    'POKE_DB_VOLUME',
  ]);
  assert.equal(exported.COMPOSE_PROJECT_NAME, v.POKE_DB_PROJECT);
  assert.equal(exported.POKE_CHECKOUT, root);
  assert.match(dev.stderr, /ignoring COMPOSE_PROJECT_NAME=someone-else/);
});
