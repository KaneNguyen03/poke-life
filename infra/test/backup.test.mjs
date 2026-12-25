import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import {
  existsSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';

const repo = resolve(import.meta.dirname, '../..');
const DUMP = 'PGDMP whole database';
const ACCESS_KEY = randomBytes(16).toString('hex');
const SECRET_KEY = randomBytes(32).toString('hex');
const PRODUCTION_KEY = randomBytes(16).toString('hex');
const BUCKET = 'poke-backup-stand-in';
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const STAND_IN = `#!/usr/bin/env bash
printf '%s\\n' "\${*:6}" >> "$0.calls"
if [[ "\${*:6}" == "exec -T db pg_isready -U poke -q" ]]; then
  down=$(cat "$0.down" 2>/dev/null || echo "\${STAND_IN_DB_DOWN:-0}")
  echo $((down - 1)) > "$0.down"
  ((down <= 0)) || exit 2
fi
[[ "\${*:6}" == "exec -T db pg_dump -U poke -d poke --format=custom" ]] && printf '%s' '${DUMP}'
exit 0
`;

const temp = (prefix) => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
};

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();

function signatureMatches(request, secret) {
  const auth =
    /^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/([^/]+)\/aws4_request, ?SignedHeaders=([^,]+), ?Signature=([0-9a-f]{64})$/.exec(
      request.headers.authorization ?? '',
    );
  if (!auth) return false;
  const [, , date, region, service, signed, signature] = auth;
  const [path, query = ''] = request.url.split('?');
  const canonical = [
    request.method,
    path,
    query,
    signed
      .split(';')
      .map((name) => `${name}:${String(request.headers[name]).trim()}\n`)
      .join(''),
    signed,
    request.headers['x-amz-content-sha256'],
  ].join('\n');
  const scope = `${date}/${region}/${service}/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', request.headers['x-amz-date'], scope, sha256(canonical)].join(
    '\n',
  );
  const key = [date, region, service, 'aws4_request'].reduce(hmac, `AWS4${secret}`);
  return hmac(key, toSign).toString('hex') === signature;
}

function standInR2() {
  const dir = temp('r2-stand-in-');
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-subj',
      '/CN=127.0.0.1',
      '-addext',
      'subjectAltName=IP:127.0.0.1',
      '-keyout',
      join(dir, 'key.pem'),
      '-out',
      join(dir, 'cert.pem'),
    ],
    { stdio: 'ignore' },
  );
  const uploads = [];
  const answers = { mode: 'ok' };
  const server = createServer(
    { key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) },
    (request, response) => {
      const chunks = [];
      request.on('data', (chunk) => chunks.push(chunk));
      request.on('end', () => {
        if (answers.mode === 'answer') {
          uploads.push({ url: request.url, answered: answers.status });
          response.writeHead(
            answers.status,
            answers.status < 300 ? {} : { location: answers.location },
          );
          response.end(answers.status === 204 ? undefined : answers.body);
          return;
        }
        if (answers.mode === 'redirect') {
          uploads.push({ url: request.url, redirected: true });
          response.writeHead(307, { location: answers.location });
          response.end();
          return;
        }
        if (answers.mode === 'hang') {
          uploads.push({ url: request.url, hung: true });
          return;
        }
        setTimeout(() => {
          uploads.push({
            method: request.method,
            url: request.url,
            headers: request.headers,
            body: Buffer.concat(chunks).toString(),
            signed: signatureMatches(request, SECRET_KEY),
            commandLines: execFileSync('ps', ['-eo', 'args='], { encoding: 'utf8' }),
          });
          if (answers.mode === 'fail') response.writeHead(500);
          response.end();
        }, 500);
      });
    },
  );
  return {
    cert: join(dir, 'cert.pem'),
    key: join(dir, 'key.pem'),
    uploads,
    answers,
    listen: () =>
      new Promise((done) => server.listen(0, '127.0.0.1', () => done(server.address().port))),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

function checkout({ current = 'v1.4.0' } = {}) {
  const dir = temp('backup-test-');
  mkdirSync(join(dir, 'infra'));
  mkdirSync(join(dir, 'scripts'));
  cpSync(join(repo, 'infra/backup.sh'), join(dir, 'infra/backup.sh'));
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  if (current) writeFileSync(join(dir, 'infra/.current'), `${current}\n`);
  return dir;
}

function backup(dir, env, { killAfterMs = 60_000 } = {}) {
  return new Promise((done) => {
    const started = Date.now();
    const child = spawn('bash', [join(dir, 'infra/backup.sh')], {
      detached: true,
      env: { PATH: process.env.PATH, HOME: dir, ...env },
    });
    const killer = setTimeout(() => process.kill(-child.pid, 'SIGKILL'), killAfterMs);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('close', (status) => {
      clearTimeout(killer);
      done({ status, stdout, stderr, seconds: (Date.now() - started) / 1000 });
    });
  });
}

const dumpsIn = (dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith('.dump'))
    .sort();

describe('infra/backup.sh', () => {
  const r2 = standInR2();
  let endpoint;
  before(async () => {
    endpoint = `https://127.0.0.1:${await r2.listen()}`;
  });
  after(() => r2.close());

  function credentials(lines) {
    const file = join(temp('r2-credentials-'), 'r2.env');
    writeFileSync(file, `${lines.join('\n')}\n`, { mode: 0o600 });
    return file;
  }

  const good = () =>
    credentials([
      `R2_ENDPOINT=${endpoint}`,
      `R2_BUCKET=${BUCKET}`,
      `R2_ACCESS_KEY_ID=${ACCESS_KEY}`,
      `R2_SECRET_ACCESS_KEY=${SECRET_KEY}`,
    ]);

  it('dumps the whole database to a file only its owner can read, outside the checkout, and copies it off the host over TLS', async () => {
    const backups = join(temp('backups-'), 'poke-life');
    const run = await backup(checkout(), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
    });
    assert.equal(run.status, 0, run.stderr);
    const [name] = dumpsIn(backups);
    assert.match(name, /^poke-life-\d{4}-\d{2}-\d{2}T\d{6}Z\.dump$/);
    assert.equal(readFileSync(join(backups, name), 'utf8'), DUMP);
    assert.equal(statSync(join(backups, name)).mode & 0o777, 0o600);
    assert.equal(statSync(backups).mode & 0o777, 0o700);

    const upload = r2.uploads.at(-1);
    assert.equal(upload.method, 'PUT');
    assert.equal(upload.url, `/${BUCKET}/poke-life/${name}`);
    assert.equal(upload.body, DUMP);
    assert.equal(upload.headers['x-amz-content-sha256'], sha256(DUMP));
    assert.match(
      upload.headers.authorization,
      new RegExp(`^AWS4-HMAC-SHA256 Credential=${ACCESS_KEY}/\\d{8}/auto/s3/aws4_request,`),
    );
    assert.equal(upload.signed, true);
  });

  it('puts no credential, bucket or endpoint on a command line while it copies', async () => {
    await backup(checkout(), {
      POKE_BACKUP_DIR: join(temp('backups-'), 'poke-life'),
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
    });
    const { commandLines } = r2.uploads.at(-1);
    assert.match(commandLines, /^curl -q --silent --show-error --fail --config -$/m);
    for (const value of [ACCESS_KEY, SECRET_KEY, BUCKET, endpoint])
      assert.ok(!commandLines.includes(value), `a command line holds ${value}`);
  });

  it('keeps the newest copy of each of 7 days and of each of 4 weeks, by the dates in the file names', async () => {
    const backups = temp('backups-');
    const days = [];
    for (
      let day = new Date('2025-03-31T00:00:00Z');
      day >= new Date('2025-02-01T00:00:00Z');
      day.setUTCDate(day.getUTCDate() - 1)
    )
      days.push(day.toISOString().slice(0, 10));
    for (const day of days) writeFileSync(join(backups, `poke-life-${day}T023000Z.dump`), 'old');
    writeFileSync(join(backups, 'poke-life-2025-03-31T010000Z.dump'), 'older of the same day');
    writeFileSync(join(backups, 'notes.txt'), 'not a backup');
    const run = await backup(checkout(), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
    });
    assert.equal(run.status, 0, run.stderr);
    const kept = dumpsIn(backups).filter((name) => name.startsWith('poke-life-2025-'));
    assert.deepEqual(kept, [
      'poke-life-2025-03-23T023000Z.dump',
      'poke-life-2025-03-26T023000Z.dump',
      'poke-life-2025-03-27T023000Z.dump',
      'poke-life-2025-03-28T023000Z.dump',
      'poke-life-2025-03-29T023000Z.dump',
      'poke-life-2025-03-30T023000Z.dump',
      'poke-life-2025-03-31T023000Z.dump',
    ]);
    assert.equal(dumpsIn(backups).length, 8);
    assert.ok(readdirSync(backups).includes('notes.txt'));
  });

  it('keeps the dump but fails when it cannot copy it off the host', async () => {
    for (const lines of [
      null,
      [
        `R2_ENDPOINT=${endpoint.replace('https', 'http')}`,
        `R2_BUCKET=${BUCKET}`,
        `R2_ACCESS_KEY_ID=${ACCESS_KEY}`,
        `R2_SECRET_ACCESS_KEY=${SECRET_KEY}`,
      ],
      [`R2_ENDPOINT=${endpoint}`, `R2_BUCKET=${BUCKET}`, `R2_ACCESS_KEY_ID=${ACCESS_KEY}`],
    ]) {
      const backups = temp('backups-');
      const run = await backup(checkout(), {
        POKE_BACKUP_DIR: backups,
        POKE_R2_CREDENTIALS: lines ? credentials(lines) : join(backups, 'missing.env'),
        CURL_CA_BUNDLE: r2.cert,
      });
      assert.equal(run.status, 1);
      assert.match(run.stderr, /^backup: wrote .*\.dump, but made no off-host copy: /m);
      assert.equal(dumpsIn(backups).length, 1);
    }
  });

  it('fails, and keeps the dump, when the copy itself fails', async () => {
    r2.answers.mode = 'fail';
    const backups = temp('backups-');
    const tried = r2.uploads.length;
    const run = await backup(checkout(), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
    });
    r2.answers.mode = 'ok';
    assert.equal(r2.uploads.length, tried + 1);
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /^backup: wrote .*\.dump, but the off-host copy failed or passed its deadline of 1800 s$/m,
    );
    assert.equal(dumpsIn(backups).length, 1);
  });

  it('gives up on a copy that never answers by the deadline its credentials file sets, and keeps the dump', async () => {
    r2.answers.mode = 'hang';
    const backups = temp('backups-');
    const run = await backup(
      checkout(),
      {
        POKE_BACKUP_DIR: backups,
        POKE_R2_CREDENTIALS: credentials([
          `R2_ENDPOINT=${endpoint}`,
          `R2_BUCKET=${BUCKET}`,
          `R2_ACCESS_KEY_ID=${ACCESS_KEY}`,
          `R2_SECRET_ACCESS_KEY=${SECRET_KEY}`,
          'R2_COPY_DEADLINE_SECONDS=2',
        ]),
        CURL_CA_BUNDLE: r2.cert,
      },
      { killAfterMs: 20_000 },
    );
    r2.answers.mode = 'ok';
    assert.equal(r2.uploads.at(-1)?.hung, true);
    assert.equal(run.status, 1);
    assert.ok(run.seconds < 10, `it ran ${run.seconds} s`);
    assert.match(
      run.stderr,
      /^backup: wrote .*\.dump, but the off-host copy failed or passed its deadline of 2 s$/m,
    );
    assert.equal(dumpsIn(backups).length, 1);
  });

  it("leaves production's folder, credentials and key prefix alone on a rehearsal run with every default", async () => {
    const home = temp('home-');
    const today = new Date().toISOString().slice(0, 10);
    const production = join(home, '.local/state/poke-life/backups');
    mkdirSync(production, { recursive: true, mode: 0o700 });
    const productionDump = `poke-life-${today}T000001Z.dump`;
    writeFileSync(join(production, productionDump), 'production dump of today');
    mkdirSync(join(home, '.config/poke-life'), { recursive: true });
    writeFileSync(
      join(home, '.config/poke-life/r2.env'),
      [
        `R2_ENDPOINT=${endpoint}`,
        `R2_BUCKET=${BUCKET}`,
        `R2_ACCESS_KEY_ID=${PRODUCTION_KEY}`,
        `R2_SECRET_ACCESS_KEY=${SECRET_KEY}`,
      ].join('\n') + '\n',
      { mode: 0o600 },
    );
    const uploads = r2.uploads.length;
    const run = await backup(checkout({ current: 'local-good' }), {
      HOME: home,
      CURL_CA_BUNDLE: r2.cert,
    });
    const sent = r2.uploads.slice(uploads);
    assert.deepEqual(readdirSync(production), [productionDump]);
    assert.equal(
      readFileSync(join(production, productionDump), 'utf8'),
      'production dump of today',
    );
    assert.deepEqual(
      sent.filter((upload) => upload.headers?.authorization?.includes(PRODUCTION_KEY)),
      [],
    );
    assert.deepEqual(
      sent.filter((upload) => upload.url.startsWith(`/${BUCKET}/poke-life/`)),
      [],
    );
    assert.match(
      dumpsIn(join(home, '.local/state/poke-life-rehearsal/backups')).join(),
      /^poke-life-rehearsal-\d{4}-\d{2}-\d{2}T\d{6}Z\.dump$/,
    );
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /made no off-host copy: .*\/\.config\/poke-life-rehearsal\/r2\.env is missing$/m,
    );

    const productionRun = await backup(checkout(), { HOME: home, CURL_CA_BUNDLE: r2.cert });
    assert.equal(productionRun.status, 0, productionRun.stderr);
    assert.match(dumpsIn(production).join(), new RegExp(`^poke-life-${today}T\\d{6}Z\\.dump$`));
    assert.notDeepEqual(dumpsIn(production), [productionDump]);
    assert.match(
      r2.uploads.at(-1)?.url ?? '',
      new RegExp(`^/${BUCKET}/poke-life/poke-life-${today}T\\d{6}Z\\.dump$`),
    );
    assert.ok(r2.uploads.at(-1)?.headers.authorization.includes(PRODUCTION_KEY));
  });

  it('refuses a folder inside the checkout, and a checkout with no deployed tag', async () => {
    const dir = checkout();
    const inside = await backup(dir, { POKE_BACKUP_DIR: join(dir, 'backups') });
    assert.equal(inside.status, 1);
    assert.match(
      inside.stderr,
      /is inside the checkout; set POKE_BACKUP_DIR to a folder outside it/,
    );
    const none = await backup(checkout({ current: '' }), { POKE_BACKUP_DIR: temp('backups-') });
    assert.equal(none.status, 1);
    assert.match(none.stderr, /infra\/\.current names no deployed tag/);
  });

  it('uploads a rehearsal dump under the rehearsal project, never under poke-life/', async () => {
    const backups = temp('backups-');
    const run = await backup(checkout({ current: 'local-good' }), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
    });
    assert.equal(run.status, 0, run.stderr);
    const [name] = dumpsIn(backups);
    assert.match(name, /^poke-life-rehearsal-\d{4}-\d{2}-\d{2}T\d{6}Z\.dump$/);
    assert.equal(r2.uploads.at(-1).url, `/${BUCKET}/poke-life-rehearsal/${name}`);
  });

  it('refuses a copy deadline that is not a number of seconds, and keeps the dump', async () => {
    const backups = temp('backups-');
    const run = await backup(checkout(), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: credentials([
        `R2_ENDPOINT=${endpoint}`,
        `R2_BUCKET=${BUCKET}`,
        `R2_ACCESS_KEY_ID=${ACCESS_KEY}`,
        `R2_SECRET_ACCESS_KEY=${SECRET_KEY}`,
        'R2_COPY_DEADLINE_SECONDS=soon',
      ]),
      CURL_CA_BUNDLE: r2.cert,
    });
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /made no off-host copy: R2_COPY_DEADLINE_SECONDS in .* is not a number of seconds$/m,
    );
    assert.equal(dumpsIn(backups).length, 1);
  });

  it('leaves alone a file whose name holds an impossible date, and still backs up', async () => {
    const backups = temp('backups-');
    writeFileSync(join(backups, 'poke-life-2026-02-30T023000Z.dump'), 'not a real day');
    writeFileSync(join(backups, 'poke-life-2025-03-31T023000Z.dump'), 'an old one');
    const run = await backup(checkout(), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
    });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readdirSync(backups).includes('poke-life-2026-02-30T023000Z.dump'));
    assert.equal(dumpsIn(backups).length, 3);
  });

  it('tries the database 36 times, 5 s apart, before it gives up, and dumps nothing', async () => {
    const bin = temp('backup-sleep-');
    writeFileSync(
      join(bin, 'sleep'),
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${join(bin, 'slept')}"\n`,
      {
        mode: 0o755,
      },
    );
    const backups = temp('backups-');
    const dir = checkout();
    const run = await backup(dir, {
      PATH: `${bin}:${process.env.PATH}`,
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      STAND_IN_DB_DOWN: '100',
    });
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /^backup: the database did not answer for 3 minutes, so nothing is dumped$/m,
    );
    assert.deepEqual(
      readFileSync(join(bin, 'slept'), 'utf8').trim().split('\n'),
      Array(36).fill('5'),
    );
    const calls = readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8').trim().split('\n');
    assert.equal(calls.filter((call) => call === 'exec -T db pg_isready -U poke -q').length, 36);
    assert.ok(!calls.some((call) => call.includes('pg_dump')));
    assert.deepEqual(dumpsIn(backups), []);
  });

  it('waits for the database to answer before it dumps, as after a boot', async () => {
    const backups = temp('backups-');
    const run = await backup(checkout(), {
      POKE_BACKUP_DIR: backups,
      POKE_R2_CREDENTIALS: good(),
      CURL_CA_BUNDLE: r2.cert,
      STAND_IN_DB_DOWN: '1',
    });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.seconds >= 5, `it ran ${run.seconds} s`);
    assert.equal(dumpsIn(backups).length, 1);
  });
  for (const [where, file] of [
    ['HOME', '.curlrc'],
    ['CURL_HOME', '.curlrc'],
    ['XDG_CONFIG_HOME', '.curlrc'],
  ])
    it(`reads no curl configuration of ${where}: a redirect is not followed and no trace is written`, async () => {
      const elsewhere = [];
      const second = createServer(
        { key: readFileSync(r2.key), cert: readFileSync(r2.cert) },
        (request, response) => {
          elsewhere.push(request.url);
          response.end();
        },
      );
      const port = await new Promise((done) =>
        second.listen(0, '127.0.0.1', () => done(second.address().port)),
      );
      const config = temp('curl-config-');
      const trace = join(config, 'trace.txt');
      writeFileSync(join(config, file), `location\ntrace-ascii = "${trace}"\n`);
      r2.answers.mode = 'redirect';
      r2.answers.location = `https://127.0.0.1:${port}/elsewhere`;
      try {
        await backup(checkout(), {
          POKE_BACKUP_DIR: join(temp('backups-'), 'poke-life'),
          POKE_R2_CREDENTIALS: good(),
          CURL_CA_BUNDLE: r2.cert,
          [where]: config,
        });
      } finally {
        r2.answers.mode = 'ok';
        second.closeAllConnections();
        second.close();
      }
      assert.ok(r2.uploads.at(-1)?.redirected);
      assert.deepEqual(elsewhere, []);
      assert.ok(!existsSync(trace));
    });
  for (const [status, copied] of [
    [301, false],
    [307, false],
    [200, true],
    [204, true],
  ])
    it(`counts the copy as made only when the endpoint takes it with a 2xx answer: ${status}`, async () => {
      const elsewhere = [];
      const second = createServer(
        { key: readFileSync(r2.key), cert: readFileSync(r2.cert) },
        (request, response) => {
          elsewhere.push(request.url);
          response.end();
        },
      );
      const port = await new Promise((done) =>
        second.listen(0, '127.0.0.1', () => done(second.address().port)),
      );
      const answerBody = `answer-body-${randomBytes(8).toString('hex')}`;
      Object.assign(r2.answers, {
        mode: 'answer',
        status,
        body: answerBody,
        location: `https://127.0.0.1:${port}/elsewhere`,
      });
      const backups = join(temp('backups-'), 'poke-life');
      let run;
      try {
        run = await backup(checkout(), {
          POKE_BACKUP_DIR: backups,
          POKE_R2_CREDENTIALS: good(),
          CURL_CA_BUNDLE: r2.cert,
        });
      } finally {
        r2.answers.mode = 'ok';
        second.closeAllConnections();
        second.close();
      }
      const [name] = dumpsIn(backups);
      assert.match(name, /^poke-life-\d{4}-\d{2}-\d{2}T\d{6}Z\.dump$/);
      assert.equal(r2.uploads.at(-1)?.answered, status);
      if (copied) {
        assert.equal(run.status, 0, run.stderr);
        assert.equal(
          run.stdout.trimEnd().split('\n').at(-1),
          `backup: copied ${name} off the host`,
        );
      } else {
        assert.equal(run.status, 1);
        assert.ok(!run.stdout.includes('copied'));
        assert.equal(
          run.stderr.trimEnd().split('\n').at(-1),
          `backup: wrote ${join(backups, name)}, but made no off-host copy: the endpoint answered HTTP ${status}`,
        );
      }
      assert.deepEqual(elsewhere, []);
      assert.ok(!`${run.stdout}${run.stderr}`.includes(answerBody));
    });
});
