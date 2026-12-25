import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const receivers = [];
after(() => Promise.all(receivers.map((close) => close())));

const STAND_IN = `#!/usr/bin/env bash
if [[ "\${*: -1}" == "--environment" ]]; then
  if [[ -v STAND_IN_ENVIRONMENT ]]; then
    printf '%s\\n' "$STAND_IN_ENVIRONMENT"
  elif [[ -z \${STAND_IN_NO_EMAIL-} ]]; then
    printf 'JWT_SECRET=not-for-the-job\\nADMIN_EMAIL=owner@example.com\\n'
  fi
  exit 0
fi
if [[ "\${*:6}" == "exec -T db pg_isready -U poke -q" ]]; then
  down=$(cat "$0.down" 2>/dev/null || echo "\${STAND_IN_DB_DOWN:-0}")
  echo $((down - 1)) 2>/dev/null > "$0.down"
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
} 2>/dev/null >> "$0.calls"
[[ -z \${STAND_IN_STDERR_LINE-} ]] || printf '%s\\n' "$STAND_IN_STDERR_LINE" >&2
[[ -z \${STAND_IN_SLOW-} ]] || exec sleep 30
if [[ -n \${STAND_IN_FAIL-} ]]; then
  printf '%s\\n' "$STAND_IN_LAST_LINE" >&2
  exit "$STAND_IN_FAIL"
fi
`;

const BACKUP_STAND_IN = `#!/usr/bin/env bash
printf '%s\\n' "\${STAND_IN_BACKUP_LINE:-backup: wrote poke-life-2026-12-24T193000Z.dump (180000 bytes)}" >&2
exit "\${STAND_IN_BACKUP_STATUS:-0}"
`;

function checkoutFor(current, { realBackup = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'job-test-'));
  made.push(dir);
  mkdirSync(join(dir, 'infra/systemd'), { recursive: true });
  mkdirSync(join(dir, 'scripts'));
  cpSync(join(repo, 'infra/systemd/poke-life-job.sh'), join(dir, 'infra/systemd/poke-life-job.sh'));
  if (realBackup) cpSync(join(repo, 'infra/backup.sh'), join(dir, 'infra/backup.sh'));
  else writeFileSync(join(dir, 'infra/backup.sh'), BACKUP_STAND_IN, { mode: 0o755 });
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  if (current) writeFileSync(join(dir, 'infra/.current'), `${current}\n`);
  return dir;
}

const callsOf = (dir) =>
  existsSync(join(dir, 'scripts/docker.sh.calls'))
    ? readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8')
        .split('---\n')
        .filter(Boolean)
        .map((call) => call.trim().split('\n'))
    : [];

function job(argument, { current = 'v2.0.0', env = {}, noEmail = false, realBackup = false } = {}) {
  const dir = checkoutFor(current, { realBackup });
  const run = spawnSync(
    'bash',
    [join(dir, 'infra/systemd/poke-life-job.sh'), ...(argument ? [argument] : [])],
    {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, ...(noEmail ? { STAND_IN_NO_EMAIL: '1' } : {}), ...env },
    },
  );
  return { ...run, calls: callsOf(dir) };
}

function jobAsync(
  argument,
  { current = 'v2.0.0', env = {}, signal, after: afterMs = 1000, unwritable = false } = {},
) {
  const dir = checkoutFor(current);
  const started = Date.now();
  const script = join(dir, 'infra/systemd/poke-life-job.sh');
  const command = unwritable
    ? ['-c', `trap '' XFSZ; ulimit -f 0; exec bash "$0" "$1"`, script, argument]
    : [script, argument];
  const child = spawn('bash', command, {
    detached: true,
    env: { PATH: process.env.PATH, ...env },
  });
  if (signal) setTimeout(() => process.kill(-child.pid, signal), afterMs);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => (stdout += chunk));
  child.stderr.on('data', (chunk) => (stderr += chunk));
  return new Promise((done) =>
    child.on('close', (status) =>
      done({
        status,
        stdout,
        stderr,
        ms: Date.now() - started,
        ended: Date.now(),
        calls: callsOf(dir),
      }),
    ),
  );
}

async function receiver(mode = 'accept', redirectTo = '') {
  const requests = [];
  const sockets = new Set();
  const server = createServer((request, response) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      requests.push({
        at: Date.now(),
        method: request.method,
        url: request.url,
        headers: request.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
      if (mode === 'hang') {
        setTimeout(() => request.socket.destroy(), 15_000).unref();
        return;
      }
      if (mode === 'redirect') {
        response.writeHead(307, { location: redirectTo });
        response.end();
        return;
      }
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end('{"id":"stand-in"}');
    });
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  const close = () =>
    new Promise((done) => {
      sockets.forEach((socket) => socket.destroy());
      if (server.listening) server.close(() => done());
      else done();
    });
  receivers.push(close);
  return { port, requests, close };
}

async function closedPort() {
  const server = createServer();
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  await new Promise((done) => server.close(done));
  return port;
}

const marked = () => `marker${randomBytes(8).toString('hex')}`;

function environmentWith(dsn) {
  const values = {
    POSTGRES_PASSWORD: marked(),
    JWT_SECRET: marked(),
    TUNNEL_TOKEN: marked(),
    ANTHROPIC_API_KEY: marked(),
    ADMIN_EMAIL: `${marked()}@example.com`,
    AI_MONTHLY_BUDGET_USD: '5',
    ...(dsn === undefined ? {} : { SENTRY_DSN: dsn }),
  };
  return {
    values,
    text: Object.entries(values)
      .map(([name, value]) => `${name}=${value}`)
      .join('\n'),
  };
}

const eventsOf = (request) =>
  request.body
    .trimEnd()
    .split('\n')
    .map((line) => JSON.parse(line));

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
    const backup = job('backup', { current: '', realBackup: true, env: { HOME: tmpdir() } });
    assert.equal(backup.status, 1);
    assert.equal(
      backup.stderr,
      'backup: infra/.current names no deployed tag, so there is no database to back up\n',
    );
    const none = job(undefined);
    assert.equal(none.status, 1);
    assert.match(none.stderr, /usage: infra\/systemd\/poke-life-job\.sh backup\|cleanup\|reset/);
  });

  it('tries the database 36 times, 5 s apart, before it gives up', () => {
    const bin = mkdtempSync(join(tmpdir(), 'job-sleep-'));
    made.push(bin);
    writeFileSync(
      join(bin, 'sleep'),
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${join(bin, 'slept')}"\n`,
      {
        mode: 0o755,
      },
    );
    const run = job('cleanup', {
      env: { PATH: `${bin}:${process.env.PATH}`, STAND_IN_DB_DOWN: '100' },
    });
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /^poke-life-job: the database did not answer for 3 minutes, so the job did not run$/m,
    );
    assert.deepEqual(
      readFileSync(join(bin, 'slept'), 'utf8').trim().split('\n'),
      Array(36).fill('5'),
    );
    assert.equal(run.calls.length, 0);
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

describe('infra/systemd/poke-life-job.sh reports a failed job to Sentry', () => {
  const FAILURES = [
    {
      name: 'backup',
      current: 'v2.0.0',
      env: {
        STAND_IN_BACKUP_STATUS: '3',
        STAND_IN_BACKUP_LINE:
          'backup: wrote /home/someone/.local/state/poke-life/backups/poke-life-2026-12-24T193000Z.dump, but made no off-host copy: /home/someone/.config/poke-life/r2.env is missing',
      },
      status: 3,
      project: 'poke-life',
      lastLine:
        'backup: wrote poke-life-2026-12-24T193000Z.dump, but made no off-host copy: r2.env is missing',
    },
    {
      name: 'cleanup',
      current: 'local-good',
      env: {
        STAND_IN_FAIL: '1',
        STAND_IN_LAST_LINE: 'PrismaClientKnownRequestError: value markerquoted is not unique',
      },
      status: 1,
      project: 'poke-life-rehearsal',
      lastLine: undefined,
    },
    {
      name: 'reset',
      current: 'v2.0.0',
      env: {},
      noEmail: true,
      status: 1,
      project: 'poke-life',
      lastLine: 'poke-life-job: infra/.env sets no ADMIN_EMAIL',
    },
  ];

  for (const failure of FAILURES)
    it(`a failed ${failure.name} sends one report to the address SENTRY_DSN names: the job, its exit status, the time, the project, and its last line when the job's own code wrote it`, async () => {
      const sentry = await receiver();
      const key = marked();
      const password = marked();
      const { values, text } = environmentWith(`http://${key}@127.0.0.1:${sentry.port}/42`);
      const environment = failure.noEmail ? text.replace(/^ADMIN_EMAIL=.*\n/m, '') : text;
      const before = new Date().toISOString().slice(0, 19);
      const run = await jobAsync(failure.name, {
        current: failure.current,
        env: { ...failure.env, STAND_IN_ENVIRONMENT: environment, ADMIN_PASSWORD: password },
      });
      const after = new Date().toISOString().slice(0, 19);
      await sentry.close();
      assert.equal(run.status, failure.status, run.stderr);
      assert.equal(sentry.requests.length, 1);
      const [request] = sentry.requests;
      assert.equal(request.method, 'POST');
      assert.equal(request.url, '/api/42/envelope/');
      assert.equal(request.headers['content-type'], 'application/x-sentry-envelope');
      assert.equal(
        request.headers['x-sentry-auth'],
        `Sentry sentry_version=7, sentry_key=${key}, sentry_client=poke-life-job/2.0.0`,
      );
      const [header, item, event] = eventsOf(request);
      assert.deepEqual(Object.keys(header).sort(), ['event_id', 'sent_at']);
      assert.deepEqual(item, { type: 'event' });
      assert.equal(header.event_id, event.event_id);
      assert.match(event.event_id, /^[0-9a-f]{32}$/);
      assert.match(event.timestamp, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
      assert.ok(event.timestamp.slice(0, 19) >= before && event.timestamp.slice(0, 19) <= after);
      assert.deepEqual(
        { ...event, event_id: '<id>', timestamp: '<time>' },
        {
          event_id: '<id>',
          timestamp: '<time>',
          platform: 'other',
          level: 'error',
          logger: 'poke-life-job',
          message: { formatted: `${failure.name} failed with exit status ${failure.status}` },
          tags: {
            job: failure.name,
            exit_status: String(failure.status),
            project: failure.project,
          },
          ...(failure.lastLine ? { extra: { last_line: failure.lastLine } } : {}),
        },
      );
      const sent = JSON.stringify(sentry.requests);
      for (const [name, value] of Object.entries(values))
        if (name !== 'AI_MONTHLY_BUDGET_USD') assert.ok(!sent.includes(value), name);
      assert.ok(!sent.includes(password));
      assert.ok(!request.body.includes(key));
      assert.ok(!request.body.includes('markerquoted'));
      assert.ok(!request.body.includes('/home/'));
      assert.match(run.stderr, /^poke-life-job: sent a report of this failure to Sentry$/m);
    });

  it('reports a job that systemd stops at its time limit, with exit status 143', async () => {
    const sentry = await receiver();
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    const run = await jobAsync('cleanup', {
      env: { STAND_IN_ENVIRONMENT: text, STAND_IN_SLOW: '1' },
      signal: 'SIGTERM',
    });
    await sentry.close();
    assert.equal(run.status, 143, run.stderr);
    assert.ok(run.ms < 10_000, `${run.ms} ms`);
    assert.equal(sentry.requests.length, 1);
    const [, , event] = eventsOf(sentry.requests[0]);
    assert.deepEqual(event.tags, { job: 'cleanup', exit_status: '143', project: 'poke-life' });
  });

  it('sends nothing when the job succeeds', async () => {
    const sentry = await receiver();
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    const run = await jobAsync('cleanup', { env: { STAND_IN_ENVIRONMENT: text } });
    await sentry.close();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(sentry.requests.length, 0);
    assert.equal(run.stderr, '');
  });

  for (const [what, dsn] of [
    ['unset', undefined],
    ['empty', ''],
  ])
    it(`sends nothing with SENTRY_DSN ${what}, and the failed job ends with its own status and output`, async () => {
      const sentry = await receiver();
      const { text } = environmentWith(dsn);
      const run = await jobAsync('backup', {
        env: {
          STAND_IN_ENVIRONMENT: text,
          STAND_IN_BACKUP_STATUS: '3',
          STAND_IN_BACKUP_LINE:
            'backup: the database did not answer for 3 minutes, so nothing is dumped',
        },
      });
      await sentry.close();
      assert.equal(run.status, 3);
      assert.equal(sentry.requests.length, 0);
      assert.equal(
        run.stderr,
        'backup: the database did not answer for 3 minutes, so nothing is dumped\n',
      );
    });

  for (const mode of ['refuse', 'hang', 'redirect'])
    it(`keeps the failed job's status, and ends within the report's 5 s limit, when the receiver ${mode === 'refuse' ? 'refuses the connection' : mode === 'hang' ? 'never answers' : 'redirects'}`, async () => {
      const elsewhere = await receiver();
      const sentry =
        mode === 'refuse'
          ? undefined
          : await receiver(mode, `http://127.0.0.1:${elsewhere.port}/api/42/envelope/`);
      const port = sentry ? sentry.port : await closedPort();
      const { text } = environmentWith(`http://${marked()}@127.0.0.1:${port}/42`);
      const run = await jobAsync('backup', {
        env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3' },
      });
      await sentry?.close();
      await elsewhere.close();
      assert.equal(run.status, 3, run.stderr);
      assert.ok(run.ms < 9000, `${run.ms} ms`);
      assert.equal(elsewhere.requests.length, 0);
      assert.equal(sentry?.requests.length ?? 0, mode === 'refuse' ? 0 : 1);
      assert.match(
        run.stderr.trimEnd().split('\n').at(-1) ?? '',
        mode === 'redirect'
          ? /^poke-life-job: Sentry did not take the report of this failure \(HTTP 307\)$/
          : /^poke-life-job: the report of this failure did not reach Sentry \(curl exit \d+\)$/,
      );
    });

  for (const [what, dsn] of [
    [
      'plain http to a host other than this one',
      (port, key) => `http://${key}@127.0.0.2:${port}/42`,
    ],
    ['a secret part', (port, key) => `http://${key}:${marked()}@127.0.0.1:${port}/42`],
    ['a query', (port, key) => `http://${key}@127.0.0.1:${port}/42?x=1`],
    ['no project id', (port, key) => `http://${key}@127.0.0.1:${port}/`],
  ])
    it(`sends nothing, and says so, for a SENTRY_DSN with ${what}, as the API refuses it`, async () => {
      const sentry = await receiver();
      const { text } = environmentWith(dsn(sentry.port, marked()));
      const run = await jobAsync('backup', {
        env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3' },
      });
      await sentry.close();
      assert.equal(run.status, 3);
      assert.equal(sentry.requests.length, 0);
      assert.equal(
        run.stderr.trimEnd().split('\n').at(-1),
        'poke-life-job: SENTRY_DSN in infra/.env is not a DSN, so this failure was not reported',
      );
    });

  for (const where of ['HOME', 'CURL_HOME', 'XDG_CONFIG_HOME'])
    it(`reads no curl configuration of ${where}: the report follows no redirect and writes no trace`, async () => {
      const elsewhere = await receiver();
      const sentry = await receiver(
        'redirect',
        `http://127.0.0.1:${elsewhere.port}/api/42/envelope/`,
      );
      const config = mkdtempSync(join(tmpdir(), 'job-curl-'));
      made.push(config);
      const trace = join(config, 'trace.txt');
      writeFileSync(join(config, '.curlrc'), `location\ntrace-ascii = "${trace}"\n`);
      const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
      const run = await jobAsync('backup', {
        env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3', [where]: config },
      });
      await sentry.close();
      await elsewhere.close();
      assert.equal(run.status, 3, run.stderr);
      assert.equal(sentry.requests.length, 1);
      assert.equal(elsewhere.requests.length, 0);
      assert.ok(!existsSync(trace));
      assert.equal(
        run.stderr.trimEnd().split('\n').at(-1),
        'poke-life-job: Sentry did not take the report of this failure (HTTP 307)',
      );
    });

  it('gives up on a report that gets no answer after 5 s', async () => {
    const sentry = await receiver('hang');
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    const run = await jobAsync('backup', {
      env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3' },
    });
    await sentry.close();
    assert.equal(run.status, 3);
    assert.equal(sentry.requests.length, 1);
    const waited = run.ended - (sentry.requests[0]?.at ?? 0);
    assert.ok(waited >= 4500 && waited <= 6500, `${waited} ms`);
  });

  it('runs the job, with its own status, when no temporary file can be made, and says the report was not sent', async () => {
    const sentry = await receiver();
    const outside = mkdtempSync(join(tmpdir(), 'job-tmp-'));
    made.push(outside);
    const missing = join(outside, 'missing');
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    const run = await jobAsync('backup', {
      env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3', TMPDIR: missing },
    });
    await sentry.close();
    assert.equal(run.status, 3);
    assert.equal(sentry.requests.length, 0);
    assert.equal(
      run.stderr,
      'backup: wrote poke-life-2026-12-24T193000Z.dump (180000 bytes)\npoke-life-job: the report of this failure was not sent, as no temporary file could be made\n',
    );
    assert.ok(!existsSync(missing));
    assert.deepEqual(readdirSync(outside), []);
  });

  for (const name of ['cleanup', 'reset'])
    it(`${name} that succeeds exits 0 and sends nothing when its log cannot be written, and the journal gets each line once`, async () => {
      const sentry = await receiver();
      const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
      const run = await jobAsync(name, {
        unwritable: true,
        env: {
          STAND_IN_ENVIRONMENT: text,
          STAND_IN_STDERR_LINE: ' Container poke-life-api-run-1 Creating',
        },
      });
      await sentry.close();
      assert.equal(run.status, 0, run.stderr);
      assert.equal(sentry.requests.length, 0);
      assert.equal(run.stderr, ' Container poke-life-api-run-1 Creating\n');
    });

  it("keeps a failed job's own status when its log cannot be written, and sends no empty report", async () => {
    const sentry = await receiver();
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    const run = await jobAsync('backup', {
      unwritable: true,
      env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3' },
    });
    await sentry.close();
    assert.equal(run.status, 3, run.stderr);
    assert.equal(sentry.requests.length, 0);
    assert.equal(
      run.stderr,
      'backup: wrote poke-life-2026-12-24T193000Z.dump (180000 bytes)\npoke-life-job: the report of this failure was not sent, as its temporary file could not be written\n',
    );
  });

  it('leaves no file in the temporary folder after a report', async () => {
    const sentry = await receiver();
    const temporary = mkdtempSync(join(tmpdir(), 'job-tmp-'));
    made.push(temporary);
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    const run = await jobAsync('backup', {
      env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3', TMPDIR: temporary },
    });
    await sentry.close();
    assert.equal(run.status, 3);
    assert.equal(sentry.requests.length, 1);
    assert.deepEqual(readdirSync(temporary), []);
  });

  it('keeps control bytes, a tab and non-ASCII out of last_line, and the event stays valid JSON', async () => {
    const sentry = await receiver();
    const { text } = environmentWith(`http://${marked()}@127.0.0.1:${sentry.port}/42`);
    await jobAsync('backup', {
      env: {
        STAND_IN_ENVIRONMENT: text,
        STAND_IN_BACKUP_STATUS: '3',
        STAND_IN_BACKUP_LINE: 'backup: a\ttab, a \u0001 byte, \u00e9 and \u201c\u201d end',
      },
    });
    await sentry.close();
    assert.equal(sentry.requests.length, 1);
    const [, , event] = eventsOf(sentry.requests[0]);
    assert.equal(event.extra.last_line, 'backup: atab, a  byte,  and  end');
  });

  it('sends to the last SENTRY_DSN line, as compose keeps the last of a repeated key', async () => {
    const first = await receiver();
    const last = await receiver();
    const values = environmentWith(`http://${marked()}@127.0.0.1:${last.port}/42`);
    const text = `SENTRY_DSN=http://${marked()}@127.0.0.1:${first.port}/42\n${values.text}`;
    await jobAsync('backup', { env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3' } });
    await first.close();
    await last.close();
    assert.equal(first.requests.length, 0);
    assert.equal(last.requests.length, 1);
  });

  it('shows the DSN in no command line while the report is on its way', async () => {
    const sentry = await receiver('hang');
    const key = marked();
    const { text } = environmentWith(`http://${key}@127.0.0.1:${sentry.port}/42`);
    const running = jobAsync('backup', {
      env: { STAND_IN_ENVIRONMENT: text, STAND_IN_BACKUP_STATUS: '3' },
    });
    for (let waited = 0; sentry.requests.length === 0; waited += 50) {
      assert.ok(waited < 10_000, 'no report arrived');
      await new Promise((done) => setTimeout(done, 50));
    }
    const commands = spawnSync('ps', ['-eo', 'args'], { encoding: 'utf8' }).stdout;
    await sentry.close();
    const run = await running;
    assert.equal(run.status, 3);
    assert.match(commands, /curl/);
    assert.ok(!commands.includes(key));
  });
});

describe('infra/systemd units', () => {
  it('run each job through poke-life-job.sh, which reports a failure', () => {
    for (const name of ['cleanup', 'reset', 'backup'])
      assert.match(
        readFileSync(join(repo, 'infra/systemd', `poke-life-${name}.service`), 'utf8'),
        new RegExp(`^ExecStart=%h/poke-life-prod/infra/systemd/poke-life-job\\.sh ${name}$`, 'm'),
        name,
      );
  });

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
