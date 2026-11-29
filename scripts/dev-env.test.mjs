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
  // node runs the checkout's dev-env.mjs; any other command (npm, docker.sh) gets args as they are.
  const own = command === process.execPath;
  const out = spawnSync(command, own ? [join(root, 'scripts/dev-env.mjs'), ...args] : args, {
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

test('WEB_ORIGINS follows the web port', () => {
  const root = checkout();
  const v = values(root);
  const web = v.POKE_WEB_PORT;
  assert.equal(v.WEB_ORIGINS, `http://localhost:${web},http://127.0.0.1:${web}`);
  assert.equal(
    values(root, { POKE_WEB_PORT: '4444' }).WEB_ORIGINS,
    'http://localhost:4444,http://127.0.0.1:4444',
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
    WEB_ORIGINS: 'http://web.example',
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

// The real scripts/docker.sh, with a fake `docker` (and `id`, so the docker-group branch is taken)
// first on PATH. The fake logs its arguments and the variables compose would interpolate.
function realDockerSh(root, devEnv) {
  copyFileSync(join(repo, 'scripts/docker.sh'), join(root, 'scripts/docker.sh'));
  if (devEnv) writeFileSync(join(root, 'scripts/dev-env.mjs'), devEnv);
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin/id'), '#!/bin/sh\necho docker\n');
  writeFileSync(
    join(root, 'bin/docker'),
    `#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const e = process.env;
const pick = ['COMPOSE_PROJECT_NAME', 'POKE_CHECKOUT', 'POKE_DB_PROJECT', 'POKE_DB_PORT', 'DATABASE_URL'];
appendFileSync(e.FAKE_LOG, JSON.stringify({ args: process.argv.slice(2), env: Object.fromEntries(pick.map((k) => [k, e[k]])) }) + '\\n');
`,
  );
  writeFileSync(join(root, 'bin/package.json'), '{"type":"commonjs"}');
  chmodSync(join(root, 'bin/id'), 0o755);
  chmodSync(join(root, 'bin/docker'), 0o755);
  return { PATH: `${join(root, 'bin')}:${process.env.PATH}` };
}

test('the real scripts/docker.sh passes its arguments to dev-env, and stops when dev-env fails', () => {
  const root = checkout();
  const v = values(root);
  const path = realDockerSh(root);
  const sh = join(root, 'scripts/docker.sh');
  const up = run(root, ['compose', '-f', 'infra/compose.dev.yml', 'up'], path, sh);
  assert.equal(up.status, 0, up.stderr);
  assert.deepEqual(up.calls[0].args, ['compose', '-f', 'infra/compose.dev.yml', 'up']);
  assert.equal(up.calls[0].env.COMPOSE_PROJECT_NAME, v.POKE_DB_PROJECT);
  assert.equal(up.calls[0].env.POKE_CHECKOUT, root);
  const prod = run(
    root,
    ['compose', '-f', 'infra/compose.prod.yml', 'config'],
    { ...path, DATABASE_URL: 'postgresql://x@db/y' },
    sh,
  );
  assert.equal(prod.calls[0].env.POKE_DB_PROJECT, undefined);
  assert.equal(prod.calls[0].env.DATABASE_URL, 'postgresql://x@db/y');

  const broken = checkout();
  const bpath = realDockerSh(broken, 'console.error("boom"); process.exit(1);\n');
  const r = run(
    broken,
    ['compose', '-f', 'infra/compose.dev.yml', 'up'],
    bpath,
    join(broken, 'scripts/docker.sh'),
  );
  assert.notEqual(r.status, 0);
  assert.equal(r.calls.length, 0, 'docker must not run when dev-env fails');
});

test('a stale or copied .env block is rewritten by --sync and by every wrapped command', () => {
  const root = checkout();
  const v = values(root);
  const stale = [
    'JWT_SECRET=keep-me',
    '',
    '# >>> scripts/dev-env.mjs: this checkout. Rewritten on every run; export a variable to override.',
    'POKE_CHECKOUT=/elsewhere',
    'POKE_DB_PORT=29999',
    'DATABASE_URL=postgresql://poke:poke@127.0.0.1:29999/poke_other',
    'PORT=29998',
    '# <<< scripts/dev-env.mjs',
    '',
  ].join('\n');
  const parse = () =>
    Object.fromEntries(
      readFileSync(join(root, '.env'), 'utf8')
        .split('\n')
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => l.split(/=(.*)/s).slice(0, 2)),
    );
  for (const args of [['--sync'], [process.execPath, '-e', '']]) {
    writeFileSync(join(root, '.env'), stale);
    const r = run(root, args);
    assert.equal(r.status, 0, r.stderr);
    const env = parse();
    assert.equal(env.POKE_CHECKOUT, root, args[0]);
    assert.equal(env.DATABASE_URL, v.DATABASE_URL, args[0]);
    assert.equal(env.PORT, v.PORT, args[0]);
    assert.equal(env.JWT_SECRET, 'keep-me');
    assert.match(r.stderr, /\.env was written for checkout \/elsewhere/);
  }
});

test('the database port counts as own only with both this project and this checkout', async () => {
  const root = checkout();
  const server = await listen();
  const port = String(server.address().port);
  const v = values(root, { POKE_DB_PORT: port });
  for (const holder of [
    `${v.POKE_DB_PROJECT}\t/elsewhere\tsame-project-db-1\n`,
    `poke-life-other-abcdef\t${root}\tother-project-db-1\n`,
    `${v.POKE_DB_PROJECT}\t\tunlabelled-db-1\n`,
  ]) {
    const r = run(root, [process.execPath, '-e', 'console.log("ran")'], {
      POKE_DB_PORT: port,
      FAKE_PS: holder,
    });
    assert.equal(r.status, 1, holder);
    assert.doesNotMatch(r.stdout, /ran/);
  }
  server.close();
});

test('db:destroy leaves a decoy alone: containers and volumes it did not create, labelled or not', () => {
  const root = checkout();
  const v = values(root);
  const own = (name) => `${v.POKE_DB_PROJECT}\t${root}\t${name}\n`;
  const cases = {
    'unlabelled container': { FAKE_PS: `${v.POKE_DB_PROJECT}\t\tdecoy-db-1\n`, FAKE_VOLUMES: '' },
    'unlabelled volume': {
      FAKE_PS: own('db-1'),
      FAKE_VOLUMES: `${v.POKE_DB_PROJECT}\t\tdecoy_pgdata\n`,
    },
    'labelled foreign volume': {
      FAKE_PS: own('db-1'),
      FAKE_VOLUMES: `${v.POKE_DB_PROJECT}\t/elsewhere\tdecoy_pgdata\n`,
    },
    'labelled foreign container': {
      FAKE_PS: `${v.POKE_DB_PROJECT}\t/elsewhere\tdecoy-db-1\n`,
      FAKE_VOLUMES: '',
    },
  };
  for (const [name, fake] of Object.entries(cases)) {
    for (const env of [{}, { POKE_DB_PROJECT: v.POKE_DB_PROJECT }]) {
      const r = run(root, ['run', '-s', 'db:destroy'], { ...fake, ...env }, 'npm');
      assert.notEqual(r.status, 0, name);
      assert.match(r.stderr, /refusing to remove project/, name);
      assert.match(r.stderr, /decoy/, name);
      const removing = r.calls.filter((c) => c.args[0] === 'compose' || c.args.includes('rm'));
      assert.deepEqual(removing, [], `${name}: nothing removed`);
    }
  }
});

test('the wrapper forwards SIGTERM to its command', async () => {
  const root = checkout();
  const mark = join(root, 'signal.txt');
  const { spawn } = await import('node:child_process');
  const child = spawn(
    process.execPath,
    [
      join(root, 'scripts/dev-env.mjs'),
      process.execPath,
      '-e',
      `const fs=require('fs');process.on('SIGTERM',()=>{fs.writeFileSync(${JSON.stringify(mark)},'got');process.exit(0)});fs.writeFileSync(${JSON.stringify(mark)},'ready');setInterval(()=>{},1000)`,
    ],
    { cwd: root, env: { ...clean, FAKE_LOG: join(root, 'docker.log') }, stdio: 'ignore' },
  );
  const read = () => {
    try {
      return readFileSync(mark, 'utf8');
    } catch {
      return '';
    }
  };
  for (let i = 0; i < 200 && read() !== 'ready'; i++) await new Promise((d) => setTimeout(d, 50));
  assert.equal(read(), 'ready');
  child.kill('SIGTERM');
  await new Promise((d) => child.on('exit', d));
  assert.equal(read(), 'got');
});

test('a port held on IPv6 loopback only is still in use', async (t) => {
  const root = checkout();
  const server = await new Promise((done) => {
    const s = createServer();
    s.once('error', () => done(null));
    s.listen({ port: 0, host: '::1' }, () => done(s));
  });
  if (!server) return t.skip('no IPv6 loopback on this host');
  server.unref();
  const port = String(server.address().port);
  const r = run(root, ['--free', 'PORT', process.execPath, '-e', 'console.log("ran")'], {
    PORT: port,
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /\(PORT, set in your environment\)/);
  server.close();
});

test('the root db:* scripts refuse an exported DATABASE_URL that is not this checkout database', () => {
  const root = checkout();
  const v = values(root);
  for (const url of [
    `postgresql://poke:poke@127.0.0.1:${v.POKE_DB_PORT}/poke`,
    `postgresql://poke:poke@db.example:5432/${v.POKE_DB_NAME}`,
  ]) {
    const r = run(root, ['run', '-s', 'db:up'], { DATABASE_URL: url }, 'npm');
    assert.notEqual(r.status, 0, url);
    assert.match(r.stderr, /DATABASE_URL is exported and names .*not this checkout's database/);
    assert.deepEqual(r.calls, [], 'no docker call');
  }
  const same = run(root, ['--own-db', process.execPath, '-e', 'console.log("ran")'], {
    DATABASE_URL: `postgresql://poke:poke@localhost:${v.POKE_DB_PORT}/${v.POKE_DB_NAME}`,
  });
  assert.equal(same.status, 0, same.stderr);
  assert.match(same.stdout, /ran/);
});
