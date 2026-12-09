import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { featureNames } from './allure/features.mjs';

const script = resolve(import.meta.dirname, 'allure-run.sh');
const repo = resolve(import.meta.dirname, '../..');
const SUITES = ['api', 'web', 'domain', 'contracts', 'integration'];
const realFeatures = [
  ...featureNames(readFileSync(join(repo, 'packages/config/allure/index.js'), 'utf8')),
];
const tailnet = [100, 64 + 9, 3 * 7, 2 * 5].join('.');
const linkFor = (project, number = 6 + 1) =>
  [
    'http:',
    '',
    `${tailnet}:${4000 + 44}`,
    ['allure', 'docker', 'service'].join('-'),
    'projects',
    project,
    'reports',
    String(number),
    'index.html',
  ].join('/');
const link = linkFor('poke-life');
const git = (...args) =>
  spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).stdout.trim();
const leaks = [tailnet, link, ['allure', 'docker', 'service'].join('-'), ['ts', 'net'].join('.')];

const NPM = `#!/usr/bin/env node
const { appendFileSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const state = process.env.STUB_STATE;
const word = process.argv.slice(2).join(' ');
const step =
  word === 'run db:reset' ? 'reset'
  : word === 'run db:destroy' ? 'destroy'
  : word === 'exec -w @poke-life/api -- vitest run --project unit' ? 'api'
  : word === 'run test:int' ? 'integration'
  : (/^test -w @poke-life\\/(web|domain|contracts)$/.exec(word)?.[1] ?? 'unknown: ' + word);
appendFileSync(join(state, 'calls'), JSON.stringify({
  step,
  dir: process.env.ALLURE_RESULTS_DIR ?? null,
  credentials: 'ALLURE_USER' in process.env || 'ALLURE_PASS' in process.env,
  pid: process.pid,
}) + '\\n');
const row = JSON.parse(readFileSync(join(state, 'plan.json'), 'utf8'))[step] ?? {};
if (step === 'reset') {
  writeFileSync(join(state, 'containers'), 'stub-db-1\\n');
  writeFileSync(join(state, 'volumes'), 'stub_pgdata\\n');
}
if (step === 'destroy') {
  const running = readdirSync(state).filter((f) => {
    if (!f.startsWith('hanging-')) return false;
    try {
      const text = readFileSync('/proc/' + readFileSync(join(state, f), 'utf8') + '/stat', 'utf8');
      return !'ZX'.includes(text[text.lastIndexOf(') ') + 2]);
    } catch {
      return false;
    }
  });
  writeFileSync(join(state, 'running-at-destroy'), running.join(' '));
  writeFileSync(join(state, 'containers'), '');
  writeFileSync(join(state, 'volumes'), '');
}
for (const r of row.results ?? []) {
  const uuid = randomUUID();
  writeFileSync(join(process.env.ALLURE_RESULTS_DIR, r.file ?? uuid + '-result.json'), JSON.stringify({
    uuid, name: r.name, status: r.status, stage: 'finished',
    ...(r.historyId ? { historyId: r.historyId, fullName: r.fullName } : {}),
    labels: [{ name: 'feature', value: 'Stub feature' }, ...(r.unlabelled ? [] : [{ name: 'story', value: step }])],
  }));
}
process.stdout.write(row.output ?? 'stub ' + step + '\\n');
if (row.hang) {
  writeFileSync(join(state, 'hanging-' + step), String(process.pid));
  setInterval(() => {}, 1000);
} else process.exitCode = row.code ?? 0;
`;
const DOCKER = `#!/usr/bin/env bash
s="$STUB_STATE"
echo "$*" >> "$s/docker-calls"
[ ! -f "$s/docker-exit" ] || exit "$(cat "$s/docker-exit")"
case "$1" in
  ps) cat "$s/containers"; case " $* " in *" -a "*) cat "$s/stopped" ;; esac; [ ! -f "$s/late" ] || [ "$(grep -c '^ps' "$s/docker-calls")" -lt 2 ] || echo late-db-1 ;;
  volume) cat "$s/volumes" ;;
esac
`;
const realGit = spawnSync('bash', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
const GIT = `#!/usr/bin/env bash
s="$STUB_STATE"
case "$1" in
  fetch) echo "$*" >> "$s/git-calls"; exit "$(cat "$s/git-fetch")" ;;
  merge-base) exit "$(cat "$s/git-on-main")" ;;
  status) cat "$s/git-dirty"; exit 0 ;;
esac
exec ${realGit} "$@"
`;
const UPTIME = `#!/usr/bin/env bash
echo " 12:00:00 up 1 day,  1 user,  load average: $(cat "$STUB_STATE/load"), 0.40, 0.30"
`;
const SENDER = `#!/usr/bin/env bash
s="$STUB_STATE"
: "\${ALLURE_USER:?}" "\${ALLURE_PASS:?}"
printf '%s\\n' "$@" > "$s/sender-args"
printf 'user=%s pass=%s\\nfrom=%s\\n' "\${ALLURE_USER:+set}" "\${ALLURE_PASS:+set}" "\${ALLURE_EXECUTION_FROM:-}" > "$s/sender-env"
cp -r "$2" "$s/sent"
case "$(cat "$s/sender-mode")" in
  stderr) cat "$s/link" >&2; exit 7 ;;
  unknown) echo "send-results: failed step=project unknown project; nothing was sent" >&2; exit 4 ;;
  refused) echo "send-results: failed step=send http=500 $(cat "$s/link")" >&2; exit 22 ;;
esac
echo "sent files"
cat "$s/link"
`;

function passing(suite, n = 2) {
  return {
    results: Array.from({ length: n }, (_, i) => ({
      name: `${suite} case ${i}`,
      status: 'passed',
    })),
  };
}

function setup({
  plan = {},
  env = 'ALLURE_USER=fake-user\nALLURE_PASS=fake-pass\n',
  entry = script,
} = {}) {
  const home = mkdtempSync(join(tmpdir(), 'allure-run-test-'));
  const state = join(home, 'state');
  const bin = join(home, 'bin');
  const parent = join(home, 'runs');
  for (const d of [state, bin, parent, join(home, '.config/allure')])
    mkdirSync(d, { recursive: true });
  const write = (path, text, mode) => {
    writeFileSync(path, text);
    if (mode) chmodSync(path, mode);
  };
  write(join(bin, 'npm'), NPM, 0o700);
  write(join(bin, 'docker'), DOCKER, 0o700);
  write(join(bin, 'uptime'), UPTIME, 0o700);
  write(join(bin, 'git'), GIT, 0o700);
  write(join(home, '.config/allure/send-results.sh'), SENDER, 0o700);
  write(join(home, '.config/allure/poke-life.env'), env, 0o600);
  const full = Object.fromEntries(SUITES.map((s) => [s, passing(s)]));
  write(join(state, 'plan.json'), JSON.stringify({ ...full, ...plan }));
  for (const [f, v] of [
    ['containers', ''],
    ['stopped', ''],
    ['volumes', ''],
    ['git-fetch', '0'],
    ['git-on-main', '0'],
    ['git-dirty', ''],
    ['load', '0.50'],
    ['link', `${link}\n`],
    ['sender-mode', 'stdout'],
    ['calls', ''],
  ])
    write(join(state, f), v);
  const base = { ...process.env };
  for (const k of [
    'GITHUB_ACTIONS',
    'DATABASE_URL',
    'POKE_DB_PROJECT',
    'POKE_DB_VOLUME',
    'POKE_DB_NAME',
    'POKE_DB_PORT',
    'ALLURE_USER',
    'ALLURE_PASS',
    'TMPDIR',
  ])
    delete base[k];
  const envFor = (extra = {}) => ({
    ...base,
    HOME: home,
    PATH: `${bin}:${process.env.PATH}`,
    STUB_STATE: state,
    ALLURE_RUN_PARENT: parent,
    ...extra,
  });
  const read = (f) => (existsSync(join(state, f)) ? readFileSync(join(state, f), 'utf8') : '');
  const calls = () =>
    read('calls')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
  const run = (args = [], extra = {}, bashArgs = []) => {
    const r = spawnSync('bash', [...bashArgs, entry, ...args], {
      env: envFor(extra),
      encoding: 'utf8',
      timeout: 60000,
    });
    return { ...r, out: r.stdout + r.stderr };
  };
  const start = (args = [], extra = {}) => {
    const child = spawn('bash', [script, ...args], {
      env: envFor(extra),
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const p = { child, out: '', done: null };
    child.stdout.on('data', (d) => (p.out += d));
    child.stderr.on('data', (d) => (p.out += d));
    p.done = new Promise((res) => child.on('exit', (code, signal) => res({ code, signal })));
    runs.push(p);
    return p;
  };
  const runs = [];
  const runDir = (out) => /allure-run: results (\S+) \(outside/.exec(out)?.[1];
  const cleanup = () => {
    for (const p of runs) stopGroup(p.child);
    for (const f of existsSync(state) ? readdirSync(state) : [])
      if (f.startsWith('hanging-')) stopStub(Number(read(f)), join(bin, 'npm'));
    rmSync(home, { recursive: true, force: true });
  };
  return { home, state, bin, parent, write, read, calls, run, start, runDir, cleanup };
}

const until = async (check, what, ms = 60000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50)))
    if (check()) return;
  throw new Error(`timed out after ${ms} ms waiting for ${what}`);
};
const within = (promise, what, ms = 60000) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`timed out after ${ms} ms waiting for ${what}`)),
        ms,
      ).unref(),
    ),
  ]);
const stat = (pid) => {
  try {
    const text = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const [state, ppid, pgrp] = text.slice(text.lastIndexOf(') ') + 2).split(' ');
    return { state, ppid: Number(ppid), pgrp: Number(pgrp) };
  } catch {
    return null;
  }
};
const running = (pid) => !['Z', 'X', undefined].includes(stat(pid)?.state);
const children = (pid) =>
  readdirSync('/proc')
    .filter((d) => /^\d+$/.test(d) && stat(d)?.ppid === pid)
    .map((d) => ({ pid: Number(d), argv: cmdline(d) }));
const cmdline = (pid) => {
  try {
    return readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
  } catch {
    return [];
  }
};
const members = (pgid) =>
  readdirSync('/proc').filter((d) => /^\d+$/.test(d) && stat(d)?.pgrp === pgid && running(d));
const stopGroup = (child) => {
  if ((child.exitCode !== null || child.signalCode !== null) && !members(child.pid).length) return;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
};
const stopIf = (pid, check) => {
  if (!(pid > 0 && running(pid) && check(cmdline(pid)))) return;
  try {
    process.kill(pid, 'SIGKILL');
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
};
const stopStub = (pid, npm) => stopIf(pid, (argv) => argv.includes(npm));
const recorded = (pid) => ({ pid, argv: cmdline(pid).join('\0') });
const napping = (pid) =>
  stat(pid)?.state === 'S' &&
  children(pid).some((c) => c.argv[0]?.endsWith('sleep') && c.argv[1] === '20');
const results = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('-result.json'))
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
const noLeak = (text) => {
  for (const leak of leaks)
    assert.ok(
      !text.includes(leak),
      `output holds ${leak === link ? 'the link' : 'a server detail'}`,
    );
};

test('missing credentials or sender stops before npm, without reading credentials', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-guard-'));
  try {
    mkdirSync(join(dir, 'bin'));
    for (const tool of ['npm', 'docker']) {
      writeFileSync(join(dir, 'bin', tool), '#!/bin/sh\nexit 97\n');
      chmodSync(join(dir, 'bin', tool), 0o700);
    }
    const run = () =>
      spawnSync('bash', [script], {
        env: {
          ...process.env,
          HOME: dir,
          PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
          GITHUB_ACTIONS: '',
        },
        encoding: 'utf8',
      });
    let result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing readable ~\/.config\/allure\/poke-life.env/);
    assert.equal(result.stdout, '');
    mkdirSync(join(dir, '.config/allure'), { recursive: true });
    writeFileSync(join(dir, '.config/allure/poke-life.env'), 'exit 99\n');
    result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing executable ~\/.config\/allure\/send-results.sh/);
    assert.equal(result.stdout, '');
    writeFileSync(join(dir, '.config/allure/send-results.sh'), 'exit 98\n');
    chmodSync(join(dir, '.config/allure/send-results.sh'), 0o600);
    result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing executable/);
    result = spawnSync('bash', [script], {
      env: {
        ...process.env,
        HOME: dir,
        PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
        GITHUB_ACTIONS: 'true',
      },
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /never in GitHub Actions/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('check-results: no case, a missing label, a suite that wrote nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-check-'));
  const check = join(import.meta.dirname, 'allure/check-results.mjs');
  try {
    mkdirSync(join(dir, 'merged'));
    let r = spawnSync(process.execPath, [check, join(dir, 'merged')], { encoding: 'utf8' });
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /No Allure cases/);
    writeFileSync(
      join(dir, 'merged', 'a-result.json'),
      JSON.stringify({ labels: [{ name: 'feature', value: 'X' }] }),
    );
    r = spawnSync(process.execPath, [check, join(dir, 'merged')], { encoding: 'utf8' });
    assert.match(r.stderr, /a-result.json: missing story label/);
    for (const s of ['api', 'domain']) mkdirSync(join(dir, s));
    writeFileSync(join(dir, 'api', 'a-result.json'), '{}');
    writeFileSync(join(dir, 'domain', 'environment.properties'), '');
    r = spawnSync(process.execPath, [check, dir, 'api', 'domain'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(
      r.stderr,
      /No Allure results from domain, whose test command exited 0: a --reporter/,
    );
    writeFileSync(
      join(dir, 'merged', 'a-result.json'),
      JSON.stringify({
        labels: [
          { name: 'feature', value: 'X' },
          { name: 'story', value: 'Y' },
        ],
      }),
    );
    writeFileSync(join(dir, 'merged', 'big.webm'), '');
    truncateSync(join(dir, 'merged', 'big.webm'), 150 * 1024 * 1024 - 200);
    r = spawnSync(process.execPath, [check, join(dir, 'merged')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    truncateSync(join(dir, 'merged', 'big.webm'), 150 * 1024 * 1024);
    r = spawnSync(process.execPath, [check, join(dir, 'merged')], { encoding: 'utf8' });
    assert.match(r.stderr, /Upload must be under 150 MiB/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('video.mjs refuses a file that is not .webm or .mp4, and writes nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-video-'));
  try {
    mkdirSync(join(dir, 'out'));
    writeFileSync(join(dir, 'a.mov'), 'x');
    const r = spawnSync(
      process.execPath,
      [
        join(import.meta.dirname, 'allure/video.mjs'),
        join(dir, 'out'),
        String(Date.now()),
        'Feature',
        join(dir, 'a.mov'),
      ],
      { encoding: 'utf8' },
    );
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Expected \.webm or \.mp4/);
    assert.deepEqual(readdirSync(join(dir, 'out')), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('features are read from the map file as text, and an unknown one names the map', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-features-'));
  const cli = join(import.meta.dirname, 'allure/features.mjs');
  try {
    const map = join(dir, 'index.js');
    writeFileSync(
      map,
      "import x from 'not-installed';\n\nexport const FEATURES = {\n  'a/': 'Alpha one',\n  \"b/\": \"Beta\",\n  'c/': 'Alpha one',\n};\nexport const Y = { 'z/': 'Zeta' };\n",
    );
    assert.deepEqual([...featureNames(readFileSync(map, 'utf8'))], ['Alpha one', 'Beta']);
    let r = spawnSync(process.execPath, [cli, map, 'Beta', 'Alpha one'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    r = spawnSync(process.execPath, [cli, map, 'Beta', 'Zeta'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--feature "Zeta" is not a value of FEATURES/);
    assert.match(r.stderr, /adds its row to that map first/);
    writeFileSync(map, 'export const FEATURES = {\n  ...other,\n};\n');
    r = spawnSync(process.execPath, [cli, map, 'Beta'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cannot read the features/);
    writeFileSync(
      map,
      "export const MAP = new Map([['a/', 'Beta']]);\nexport const FEATURES_NOTE = 'Beta';\n",
    );
    r = spawnSync(process.execPath, [cli, map, 'Beta'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cannot read the features.*no `export const FEATURES/);
    assert.ok(realFeatures.length > 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the results folder is always outside the checkout, and an absolute one', () => {
  const s = setup();
  const inside = mkdtempSync(join(repo, 'allure-inside-'));
  try {
    symlinkSync(inside, join(s.home, 'link'));
    for (const env of [
      { ALLURE_RUN_PARENT: inside },
      { ALLURE_RUN_PARENT: repo },
      { ALLURE_RUN_PARENT: join(s.home, 'link') },
      { ALLURE_RUN_PARENT: '', TMPDIR: inside },
    ]) {
      const r = s.run([], env);
      assert.equal(r.status, 1, JSON.stringify(env));
      assert.match(r.stderr, /is inside the checkout; choose one outside it/);
    }
    let r = s.run([], { ALLURE_RUN_PARENT: 'relative/dir' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /ALLURE_RUN_PARENT must be an absolute folder/);
    r = s.run([], { ALLURE_RUN_PARENT: join(s.home, 'missing') });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no folder .*missing for the results/);
    assert.deepEqual(readdirSync(inside), []);
    assert.deepEqual(s.calls(), []);
  } finally {
    rmSync(inside, { recursive: true, force: true });
    s.cleanup();
  }
});

test('a clean run: every suite in order, each into its own folder, all of it sent, then the database removed', () => {
  const s = setup();
  try {
    const r = s.run(['--name', `qa $(touch ${s.home}/pwned) 'single' and spaces`]);
    assert.equal(r.status, 0, r.out);
    const run = s.runDir(r.out);
    const calls = s.calls();
    assert.deepEqual(
      calls.map((c) => c.step),
      ['reset', ...SUITES, 'destroy'],
    );
    assert.deepEqual(
      calls.slice(1, 6).map((c) => c.dir),
      SUITES.map((x) => join(run, x)),
    );
    assert.ok(
      calls.every((c) => !c.credentials),
      'npm never sees the credentials',
    );
    assert.deepEqual(s.read('sender-args').split('\n'), [
      'poke-life',
      join(run, 'merged'),
      `qa $(touch ${s.home}/pwned) 'single' and spaces`,
      '',
    ]);
    assert.equal(existsSync(join(s.home, 'pwned')), false);
    assert.match(s.read('sender-env'), /^user=set pass=set\n/);
    assert.equal(results(join(s.state, 'sent')).length, 10);
    assert.deepEqual(
      readdirSync(join(s.state, 'sent')).sort(),
      [...SUITES.flatMap((x) => readdirSync(join(run, x))), 'environment.properties'].sort(),
    );
    assert.equal(s.read('containers') + s.read('volumes'), '');
    const lines = r.stdout.trim().split('\n');
    assert.match(
      lines.at(-1),
      /every suite passed and the report was uploaded; the sender's output, with the report link, is in \S+upload.txt, which is private$/,
    );
    noLeak(r.out);
    assert.equal(readFileSync(join(run, 'upload.txt'), 'utf8'), `sent files\n${link}\n`);
    assert.equal(statSync(join(run, 'upload.txt')).mode & 0o777, 0o600);
  } finally {
    s.cleanup();
  }
});

test('run identity: default name, --pr, environment.properties and the execution link', () => {
  const sha = git('rev-parse', 'HEAD');
  const dirty = 'no';
  const branch = 'main';
  for (const [args, name, pr, from] of [
    [
      [],
      `poke-life @${sha.slice(0, 7)}`,
      '',
      `https://github.com/KaneNguyen03/poke-life/commit/${sha}`,
    ],
    [
      ['--pr', '45'],
      `poke-life#45 @${sha.slice(0, 7)}`,
      '45',
      'https://github.com/KaneNguyen03/poke-life/pull/45',
    ],
  ]) {
    const s = setup();
    try {
      const r = s.run(args);
      assert.equal(r.status, 0, r.out);
      assert.equal(s.read('sender-args').split('\n')[2], name);
      assert.equal(s.read('sender-env').split('\n')[1], `from=${from}`);
      assert.equal(
        readFileSync(join(s.state, 'sent', 'environment.properties'), 'utf8'),
        `commit=${sha}\nbranch=${branch}\npull_request=${pr}\ndirty=${dirty}\n`,
      );
    } finally {
      s.cleanup();
    }
  }
  const s = setup();
  try {
    for (const args of [
      ['--name', 'a "quoted" name'],
      ['--name', 'back\\slash'],
      ['--name', 'star*'],
      ['--name', 'what?'],
      ['--name', 'open[bracket'],
      ['--name', 'tab\there'],
      ['--name', 'line\nbreak'],
      ['--pr', '0'],
      ['--pr', 'x'],
      ['--name', ''],
    ]) {
      const r = s.run(args);
      assert.equal(r.status, 1, args.join(' '));
      assert.deepEqual(s.calls(), []);
    }
    for (const bad of ['a "q"', 'a\\b', 'x*', 'x?', 'x[', 'x\u0007'])
      assert.match(
        s.run(['--name', bad]).stderr,
        /may not hold a double quote, a backslash, \*, \?, \[ or a control character/,
      );
  } finally {
    s.cleanup();
  }
});

test('--selftest sends to the throwaway project, and only the report number is printed', () => {
  for (const [args, project] of [
    [[], 'poke-life'],
    [['--selftest'], 'poke-life-selftest'],
  ]) {
    const s = setup();
    try {
      const number = 100 + Math.floor(Math.random() * 800);
      s.write(join(s.state, 'link'), `${linkFor(project, number)}\n`);
      const r = s.run(args);
      assert.equal(r.status, 0, r.out);
      assert.equal(s.read('sender-args').split('\n')[0], project);
      const lines = r.stdout.trim().split('\n');
      assert.equal(lines.at(-2), `${project} report ${number}`);
      noLeak(r.out);
      assert.ok(!r.out.includes(`reports/${number}`));
    } finally {
      s.cleanup();
    }
  }
  const s = setup();
  try {
    s.write(join(s.state, 'link'), 'no link today\n');
    const r = s.run();
    assert.equal(r.status, 0, r.out);
    assert.doesNotMatch(r.stdout, /report \d/);
    assert.match(r.stdout.trim().split('\n').at(-1), /upload.txt, which is private$/);
  } finally {
    s.cleanup();
  }
});

test('the variables the sender requires are checked by name, as the sender script names them', () => {
  const s = setup();
  try {
    const sender = join(s.home, '.config/allure/send-results.sh');
    s.write(
      sender,
      readFileSync(sender, 'utf8').replace(
        ':?}"\n',
        ':?}" "${ALLURE_API_STUB:?}"\n[ -n "${ALLURE_BASE_STUB:-}" ] || fail env 2 "not set"\n[ -n "${ALLURE_OPTIONAL_STUB:-}" ] || x=1\n',
      ),
      0o700,
    );
    let r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /poke-life.env sets no ALLURE_API_STUB; nothing uploaded/);
    assert.equal(existsSync(join(s.state, 'sender-args')), false);
    s.write(
      join(s.home, '.config/allure/poke-life.env'),
      'ALLURE_USER=u\nALLURE_PASS=p\nALLURE_API_STUB=x\n',
      0o600,
    );
    r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /poke-life.env sets no ALLURE_BASE_STUB; nothing uploaded/);
    assert.doesNotMatch(r.stderr, /ALLURE_OPTIONAL_STUB/);
    assert.equal(existsSync(join(s.state, 'sender-args')), false);
    s.write(
      join(s.home, '.config/allure/poke-life.env'),
      'ALLURE_USER=u\nALLURE_PASS=p\nALLURE_API_STUB=x\nALLURE_BASE_STUB=y\n',
      0o600,
    );
    r = s.run();
    assert.equal(r.status, 0, r.out);
  } finally {
    s.cleanup();
  }
});

test('results that share a historyId are named in one warning, and the run goes on', () => {
  const twin = { historyId: 'h-twin', fullName: '@poke-life/domain:src/twin.test.ts#same title' };
  const s = setup({
    plan: {
      domain: {
        results: [
          { name: 'same title', status: 'passed', ...twin },
          { name: 'same title', status: 'passed', ...twin },
          { name: 'other', status: 'passed', historyId: 'h-other', fullName: 'x#other' },
        ],
      },
    },
  });
  try {
    const r = s.run();
    assert.equal(r.status, 0, r.out);
    assert.match(
      r.stdout,
      /allure-run: warning: 1 results share a historyId with another result and will show as its retries: @poke-life\/domain:src\/twin\.test\.ts \(1\)\n/,
    );
    assert.equal(results(join(s.state, 'sent')).length, 11);
  } finally {
    s.cleanup();
  }
});

test('B1: poke-life takes only a clean checkout on origin/main; anything else needs --selftest', () => {
  const sha = git('rev-parse', 'HEAD');
  const here = git('branch', '--show-current') || `detached at ${sha.slice(0, 7)}`;
  for (const [state, args, ok, why, branch] of [
    [
      { 'git-on-main': '1' },
      [],
      false,
      /HEAD [0-9a-f]{7} is not on origin\/main: poke-life takes only runs of a clean checkout of main/,
    ],
    [{ 'git-dirty': ' M x\n' }, [], false, /uncommitted changes: poke-life takes only runs/],
    [
      { 'git-fetch': '128' },
      [],
      false,
      /cannot fetch origin main to check this checkout \(check the network and the credentials for origin\): .*use --selftest/,
    ],
    [{}, [], true, null, 'main'],
    [
      { 'git-on-main': '1', 'git-dirty': ' M x\n', 'git-fetch': '128' },
      ['--selftest'],
      true,
      null,
      here,
    ],
  ]) {
    const s = setup();
    try {
      for (const [f, v] of Object.entries(state)) s.write(join(s.state, f), v);
      const r = s.run(args);
      if (ok) {
        assert.equal(r.status, 0, r.out);
        assert.equal(
          s.read('sender-args').split('\n')[0],
          args.length ? 'poke-life-selftest' : 'poke-life',
        );
        assert.match(
          readFileSync(join(s.state, 'sent', 'environment.properties'), 'utf8'),
          new RegExp(`^branch=${branch}$`, 'm'),
        );
        assert.match(
          readFileSync(join(s.state, 'sent', 'environment.properties'), 'utf8'),
          new RegExp(`^dirty=${args.length ? 'yes' : 'no'}$`, 'm'),
        );
        assert.equal(
          s.read('git-calls'),
          args.length ? '' : 'fetch -q origin +refs/heads/main:refs/remotes/origin/main\n',
        );
      } else {
        assert.equal(r.status, 1, r.out);
        assert.match(r.stderr, why);
        assert.equal(r.stderr.trim().split('\n').length, 1);
        assert.deepEqual(s.calls(), []);
        assert.equal(existsSync(join(s.state, 'sender-args')), false);
        assert.deepEqual(readdirSync(s.parent), []);
      }
    } finally {
      s.cleanup();
    }
  }
});

test('B1 with real git: only a clean checkout of the remote main reaches poke-life', () => {
  const top = mkdtempSync(join(tmpdir(), 'allure-run-b1-'));
  const remote = join(top, 'remote.git');
  const work = join(top, 'work');
  const s = setup({ entry: join(work, 'scripts/qa/allure-run.sh') });
  const id = ['-c', 'user.name=qa', '-c', 'user.email=qa@invalid', '-c', 'commit.gpgsign=false'];
  const g = (dir, ...args) => {
    const r = spawnSync(realGit, ['-C', dir, ...id, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const expect = (ok, why) => {
    rmSync(join(s.state, 'sender-args'), { force: true });
    rmSync(join(s.state, 'sent'), { recursive: true, force: true });
    const r = s.run();
    if (ok) {
      assert.equal(r.status, 0, r.out);
      assert.equal(s.read('sender-args').split('\n')[0], 'poke-life');
      assert.match(
        readFileSync(join(s.state, 'sent', 'environment.properties'), 'utf8'),
        /^branch=main$/m,
      );
    } else {
      assert.equal(r.status, 1, r.out);
      assert.match(r.stderr, why);
      assert.equal(existsSync(join(s.state, 'sender-args')), false);
    }
  };
  try {
    rmSync(join(s.bin, 'git'));
    mkdirSync(work);
    g(top, 'init', '-q', '--bare', '-b', 'main', remote);
    g(work, 'init', '-q', '-b', 'main');
    cpSync(join(repo, 'scripts'), join(work, 'scripts'), { recursive: true });
    cpSync(join(repo, '.gitignore'), join(work, '.gitignore'));
    g(work, 'add', '-A');
    g(work, 'commit', '-qm', 'base');
    g(work, 'remote', 'add', 'origin', remote);
    g(work, 'push', '-q', 'origin', 'main');
    const notOnMain =
      /is not on origin\/main: poke-life takes only runs of a clean checkout of main/;
    expect(true);
    writeFileSync(join(work, 'untracked.txt'), 'x\n');
    expect(false, /uncommitted changes: poke-life takes only runs/);
    rmSync(join(work, 'untracked.txt'));
    g(work, 'checkout', '-qb', 'feature');
    writeFileSync(join(work, 'ahead.txt'), 'x\n');
    g(work, 'add', 'ahead.txt');
    g(work, 'commit', '-qm', 'ahead');
    const ahead = g(work, 'rev-parse', 'HEAD');
    expect(false, notOnMain);
    g(work, 'branch', 'origin/main', ahead);
    expect(false, notOnMain);
    g(work, 'branch', '-D', 'origin/main');
    g(work, 'checkout', '-q', 'main');
    g(work, 'reset', '-q', '--hard', ahead);
    expect(false, notOnMain);
    g(work, 'push', '-q', 'origin', 'feature');
    g(remote, 'update-ref', 'refs/heads/main', ahead);
    expect(true);
  } finally {
    s.cleanup();
    rmSync(top, { recursive: true, force: true });
  }
});

test('the sender only ever gets poke-life or poke-life-selftest', () => {
  const s = setup();
  try {
    const names = {
      ALLURE_PROJECT: 'other',
      ALLURE_PROJECT_ID: 'other',
      PROJECT: 'other',
      POKE_ALLURE_PROJECT: 'other',
    };
    for (const args of [[], ['--selftest']]) {
      rmSync(join(s.state, 'sender-args'), { force: true });
      const r = s.run(args, names);
      assert.equal(r.status, 0, r.out);
      assert.equal(
        s.read('sender-args').split('\n')[0],
        args.length ? 'poke-life-selftest' : 'poke-life',
      );
    }
    for (const args of [['--project', 'other'], ['--project=other'], ['--selftest', 'other']]) {
      const r = s.run(args);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stderr, /usage/);
    }
  } finally {
    s.cleanup();
  }
});

test('S1: the broken result opens with the lines that name the failure', () => {
  const dir = mkdtempSync(join(tmpdir(), 'allure-suite-status-'));
  const noise = (n) =>
    Array.from({ length: n }, (_, i) => `noise line ${i}: prisma:query SELECT ${i}`);
  try {
    for (const [row, cause] of [
      ['assertion', ['FAIL  src/qa.test.ts > adds', 'AssertionError: expected 2 to be 3']],
      ['beforeAll', ['FAIL  src/qa-hook.test.ts', 'Error: planted beforeAll']],
      [
        'import',
        ['FAIL  src/qa-import.test.ts [ src/qa-import.test.ts ]', 'Error: planted import'],
      ],
      ['unhandled', ['Unhandled Rejection', 'Error: planted rejection']],
      ['coverage', ['ERROR: Coverage for lines (3.03%) does not meet global threshold (95%)']],
    ]) {
      const out = join(dir, row);
      mkdirSync(out);
      const log = join(dir, `${row}.log`);
      writeFileSync(
        log,
        [
          ...noise(30),
          ...cause,
          ...noise(10),
          ' Test Files  1 failed (1)',
          '      Tests  1 failed (1)',
          ...noise(70),
          'npm error command failed',
        ].join('\n') + '\n',
      );
      const r = spawnSync(
        process.execPath,
        [join(import.meta.dirname, 'allure/suite-status.mjs'), out, row, '1', log],
        { encoding: 'utf8' },
      );
      assert.equal(r.status, 0, r.stderr);
      const [result] = results(out);
      const first = result.statusDetails.trace.split('\n');
      assert.deepEqual(first.slice(0, cause.length), cause, row);
      assert.ok(first.slice(0, cause.length + 2).includes('Test Files  1 failed (1)'), row);
      assert.ok(first.includes('npm error command failed'), row);
      assert.equal(result.labels.find((l) => l.name === 'suite').value, 'Suite exit status');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a sender failure names its exit code and step, and says when the project does not exist', () => {
  for (const [mode, code, why] of [
    [
      'unknown',
      4,
      /project poke-life does not exist on the server; nothing was sent \(sender exit 4\)/,
    ],
    [
      'refused',
      22,
      /the upload failed \(sender exit 22, step send\): its output is in \S+upload.txt, which is private/,
    ],
  ]) {
    const s = setup();
    try {
      s.write(join(s.state, 'sender-mode'), mode);
      const r = s.run();
      assert.equal(r.status, 1);
      assert.match(r.stderr.trim().split('\n').at(-1), why);
      assert.doesNotMatch(r.out, /http=500/);
      noLeak(r.out);
      assert.ok(String(code));
    } finally {
      s.cleanup();
    }
  }
});

test('B2: the report link stays in the private file, on success and on a failed upload', () => {
  const s = setup();
  try {
    s.write(join(s.state, 'sender-mode'), 'stderr');
    const r = s.run();
    assert.equal(r.status, 1);
    const run = s.runDir(r.out);
    noLeak(r.out);
    assert.match(
      r.stderr.trim().split('\n').at(-1),
      new RegExp(
        `the upload failed \\(sender exit 7\\): its output is in ${join(run, 'upload.txt')}, which is private`,
      ),
    );
    assert.equal(readFileSync(join(run, 'upload.txt'), 'utf8'), `${link}\n`);
    assert.equal(statSync(join(run, 'upload.txt')).mode & 0o777, 0o600);
    assert.equal(s.calls().at(-1).step, 'destroy');
  } finally {
    s.cleanup();
  }
});

const failing = (suite, code, results) => ({
  [suite]: { code, results, output: `${suite} summary line\n` },
});
const rows = [
  [
    'an assertion fails',
    failing('domain', 1, [
      { name: 'adds', status: 'failed' },
      { name: 'ok', status: 'passed' },
    ]),
  ],
  ['a beforeAll throws', failing('web', 1, [{ name: 'hooked', status: 'skipped' }])],
  [
    'a test file throws at import',
    failing('contracts', 1, [{ name: 'other file', status: 'passed' }]),
  ],
  [
    'an unhandled rejection in a passing test',
    failing('contracts', 1, [{ name: 'passes', status: 'passed' }]),
  ],
  ['a coverage threshold fails', failing('domain', 1, [{ name: 'covered', status: 'passed' }])],
  [
    'an assertion failure and an import error in one suite',
    failing('web', 1, [{ name: 'adds', status: 'failed' }]),
  ],
  [
    'two suites fail, one writes nothing',
    {
      ...failing('api', 2, []),
      ...failing('integration', 1, [{ name: 'hooked', status: 'skipped' }]),
    },
  ],
];
for (const [what, plan] of rows)
  test(`B3: ${what}: every suite that exited non-zero has its own broken result, and the run exits 1`, () => {
    const s = setup({ plan });
    try {
      const r = s.run();
      assert.equal(r.status, 1, r.out);
      const sent = results(join(s.state, 'sent'));
      const bad = Object.keys(plan);
      for (const suite of SUITES) {
        const mine = sent.filter(
          (x) => x.name === `${suite}: the test command exited ${plan[suite]?.code}`,
        );
        if (!bad.includes(suite)) {
          assert.equal(
            sent.filter((x) => x.name.startsWith(`${suite}: the test command`)).length,
            0,
          );
          continue;
        }
        assert.equal(mine.length, 1, suite);
        assert.equal(mine[0].status, 'broken');
        assert.match(mine[0].statusDetails.trace, new RegExp(`${suite} summary line`));
        assert.deepEqual(
          mine[0].labels.map((l) => l.name),
          ['feature', 'story', 'suite'],
        );
      }
      for (const x of Object.values(plan).flatMap((p) => p.results))
        assert.ok(
          sent.some((y) => y.name === x.name && y.status === x.status),
          x.name,
        );
      const last = r.stderr.trim().split('\n').at(-1);
      assert.match(last, /^allure-run: uploaded; these suites' test commands exited non-zero: /);
      for (const suite of bad)
        assert.match(last, new RegExp(`${suite} \\(exit ${plan[suite].code}\\)`));
      assert.deepEqual(
        s.calls().map((c) => c.step),
        ['reset', ...SUITES, 'destroy'],
      );
      noLeak(r.out);
    } finally {
      s.cleanup();
    }
  });

test('a suite that exits 0 with no results stops the run before the upload; the database is still removed', () => {
  const s = setup({ plan: { contracts: { results: [] } } });
  try {
    const r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /No Allure results from contracts, whose test command exited 0/);
    assert.equal(existsSync(join(s.state, 'sender-args')), false);
    assert.deepEqual(
      s.calls().map((c) => c.step),
      ['reset', ...SUITES, 'destroy'],
    );
  } finally {
    s.cleanup();
  }
});

test('a result without both labels stops before the upload', () => {
  const s = setup({
    plan: { domain: { results: [{ name: 'bare', status: 'passed', unlabelled: true }] } },
  });
  try {
    const r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /missing story label/);
    assert.equal(existsSync(join(s.state, 'sender-args')), false);
    assert.equal(s.calls().at(-1).step, 'destroy');
  } finally {
    s.cleanup();
  }
});

test('N5: a file name written by two suites stops the run before the upload', () => {
  const same = { file: 'same-result.json', name: 'x', status: 'passed' };
  const s = setup({ plan: { web: { results: [same] }, domain: { results: [same] } } });
  try {
    const r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /the merged folder holds 7 files but the suites wrote 8/);
    assert.equal(existsSync(join(s.state, 'sender-args')), false);
    assert.equal(s.calls().at(-1).step, 'destroy');
  } finally {
    s.cleanup();
  }
});

test('S3: no credential value reaches the output, under bash -x, with a space or a ; in a value', () => {
  const tag = Math.random().toString(36).slice(2, 10);
  for (const [env, status] of [
    [`ALLURE_USER=u-${tag}\nALLURE_PASS='p1-${tag} p2-${tag};p3-${tag}'\n`, 0],
    [`ALLURE_USER=u-${tag}\nALLURE_PASS=p1-${tag} p2-${tag};p3-${tag}\n`, 1],
  ]) {
    const s = setup({ env });
    try {
      const r = s.run([], {}, ['-x']);
      assert.equal(r.status, status, r.out);
      const run = s.runDir(r.out);
      for (const text of [r.out, readFileSync(join(run, 'upload.txt'), 'utf8')])
        for (const part of ['u-', 'p1-', 'p2-', 'p3-']) assert.ok(!text.includes(part + tag), part);
      if (status) {
        assert.match(r.stderr, /poke-life.env sets no ALLURE_PASS; nothing uploaded/);
        assert.equal(existsSync(join(s.state, 'sender-args')), false);
      } else assert.match(s.read('sender-env'), /^user=set pass=set\n/);
      assert.equal(s.calls().at(-1).step, 'destroy');
    } finally {
      s.cleanup();
    }
  }
});

test('S2: an exported database variable is refused, by name, before anything runs', () => {
  const s = setup();
  try {
    s.write(join(s.state, 'containers'), 'kept-db-1\n');
    for (const name of ['DATABASE_URL', 'POKE_DB_PROJECT', 'POKE_DB_VOLUME', 'POKE_DB_NAME']) {
      const r = s.run([], { [name]: 'postgresql://other' });
      assert.equal(r.status, 1);
      assert.match(r.stderr, new RegExp(`allure-run: ${name} is exported`));
      assert.match(r.stderr, /scripts\/qa\/scratch\.sh new "\$\(git rev-parse HEAD\)"/);
    }
    assert.deepEqual(s.calls(), []);
    assert.equal(s.read('containers'), 'kept-db-1\n');
    s.write(join(s.state, 'containers'), '');
    const r = s.run([], { POKE_DB_PORT: '23999' });
    assert.equal(r.status, 0, r.out);
  } finally {
    s.cleanup();
  }
});

test('S2: an existing database of this checkout, in any state, is refused and left as it was', () => {
  const s = setup();
  try {
    for (const [containers, volumes, why] of [
      ['stopped-db-1\n', 'kept_pgdata\n', /database container exists: stopped-db-1/],
      ['', 'kept_pgdata\n', /database volume exists: kept_pgdata/],
    ]) {
      s.write(join(s.state, 'stopped'), containers);
      s.write(join(s.state, 'volumes'), volumes);
      const r = s.run();
      assert.equal(r.status, 1);
      assert.match(r.stderr, why);
      assert.match(
        r.stderr,
        /scripts\/qa\/scratch\.sh new "\$\(git rev-parse HEAD\)"\n {2}then npm ci/,
      );
      assert.match(
        r.stderr,
        /npm run db:destroy erases this checkout's database, so stop npm run dev first/,
      );
      assert.deepEqual(s.calls(), []);
      assert.equal(s.read('stopped') + s.read('volumes'), containers + volumes);
    }
    s.write(join(s.state, 'stopped'), '');
    s.write(join(s.state, 'volumes'), '');
    s.write(join(s.state, 'docker-exit'), '1');
    let r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /cannot list this checkout's containers/);
    rmSync(join(s.state, 'docker-exit'));
    s.write(join(s.state, 'late'), '');
    rmSync(join(s.state, 'docker-calls'));
    r = s.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /database container exists: late-db-1/);
    assert.match(r.stdout, /load average/);
    assert.deepEqual(s.calls(), []);
    assert.deepEqual(readdirSync(s.parent), []);
  } finally {
    s.cleanup();
  }
});

const signalCase = { timeout: 120000 };

test(
  'S2: an interrupt at the load gate removes nothing; a load of exactly 4 passes the gate',
  signalCase,
  async () => {
    const s = setup();
    try {
      s.write(join(s.state, 'load'), '4.01');
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
        const p = s.start();
        await until(
          () => p.out.includes('host busy') && napping(p.child.pid),
          `the load wait's sleep 20, before ${signal}`,
        );
        const nap = children(p.child.pid).map((c) => c.pid);
        process.kill(-p.child.pid, signal);
        const end = await within(p.done, `the script to exit after ${signal}`);
        assert.notEqual(end.code, 0);
        assert.deepEqual(nap.filter(running), [], 'the load wait is stopped');
        assert.deepEqual(s.calls(), []);
        assert.deepEqual(readdirSync(s.parent), []);
      }
      s.write(join(s.state, 'load'), '4.00');
      const r = s.run();
      assert.equal(r.status, 0, r.out);
      assert.doesNotMatch(r.out, /host busy/);
    } finally {
      s.cleanup();
    }
  },
);

test(
  'S2: TERM during db:reset stops it, then leaves no container and no volume',
  signalCase,
  async () => {
    const s = setup({ plan: { reset: { hang: true } } });
    try {
      const p = s.start();
      await until(
        () => s.read('hanging-reset') && p.out.includes('stub reset'),
        'db:reset to hang, relayed by the script',
      );
      const pid = Number(s.read('hanging-reset'));
      process.kill(p.child.pid, 'SIGTERM');
      const end = await within(p.done, 'the script to exit after TERM');
      assert.equal(end.code, 143);
      assert.equal(s.read('running-at-destroy'), '', 'db:reset is stopped before db:destroy');
      assert.equal(running(pid), false);
      assert.deepEqual(
        s.calls().map((c) => c.step),
        ['reset', 'destroy'],
      );
      assert.equal(s.read('containers') + s.read('volumes'), '');
    } finally {
      s.cleanup();
    }
  },
);

test(
  'S2: TERM to the script alone stops the running suite before the database is removed',
  signalCase,
  async () => {
    const s = setup({ plan: { web: { hang: true } } });
    try {
      const p = s.start();
      await until(
        () => s.read('hanging-web') && p.out.includes('stub web'),
        'the web suite to hang, relayed by the script',
      );
      const pid = Number(s.read('hanging-web'));
      process.kill(p.child.pid, 'SIGTERM');
      const end = await within(p.done, 'the script to exit after TERM');
      assert.equal(end.code, 143);
      assert.equal(s.read('running-at-destroy'), '', 'the suite is stopped before db:destroy');
      assert.equal(running(pid), false);
      assert.deepEqual(
        s.calls().map((c) => c.step),
        ['reset', 'api', 'web', 'destroy'],
      );
      assert.equal(existsSync(join(s.state, 'sender-args')), false);
    } finally {
      s.cleanup();
    }
  },
);

test(
  'S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally',
  signalCase,
  async () => {
    const guard = mkdtempSync(join(tmpdir(), 'allure-guard-path-'));
    const seen = [];
    try {
      for (const tool of ['uptime', 'docker', 'npm'])
        writeFileSync(join(guard, tool), `#!/bin/sh\necho "${tool} $*" >> "${guard}/calls"\n`, {
          mode: 0o700,
        });
      for (const [plan, load, ready, what] of [
        [{}, '4.01', (s, p) => napping(p.child.pid), "the load wait's sleep 20"],
        [
          { reset: { hang: true } },
          '0.50',
          (s, p) => s.read('hanging-reset') && p.out.includes('stub reset'),
          'db:reset to hang, relayed by the script',
        ],
      ]) {
        const s = setup({ plan });
        try {
          s.write(join(s.state, 'load'), load);
          const p = s.start([], { PATH: `${s.bin}:${guard}:${process.env.PATH}` });
          await until(() => ready(s, p), what);
          for (const pid of [p.child.pid, ...children(p.child.pid).map((c) => c.pid)])
            seen.push(recorded(pid));
          const stub = Number(s.read('hanging-reset'));
          if (stub && !seen.some((r) => r.pid === stub)) seen.push(recorded(stub));
          await assert.rejects(
            until(() => false, 'a wait that cannot end', 200),
            /^Error: timed out after 200 ms waiting for a wait that cannot end$/,
          );
        } finally {
          s.cleanup();
        }
        await until(
          () => !seen.some((r) => running(r.pid)),
          'every process of the run to stop',
          10000,
        ).catch((error) => {
          throw new Error(
            `${error.message}; still running: ${seen.filter((r) => running(r.pid)).map((r) => r.pid)}`,
          );
        });
      }
      await new Promise((r) => setTimeout(r, 1000));
      assert.equal(
        existsSync(join(guard, 'calls')) ? readFileSync(join(guard, 'calls'), 'utf8') : '',
        '',
      );
    } finally {
      for (const r of seen) stopIf(r.pid, (argv) => argv.join('\0') === r.argv);
      rmSync(guard, { recursive: true, force: true });
    }
  },
);

test(
  'cleanup still removes the temp home when a stub exits between its check and its kill',
  signalCase,
  async () => {
    const s = setup({ plan: { reset: { hang: true } } });
    const kill = process.kill;
    let stub;
    try {
      const p = s.start();
      await until(
        () => s.read('hanging-reset') && p.out.includes('stub reset'),
        'db:reset to hang, relayed by the script',
      );
      stub = recorded(Number(s.read('hanging-reset')));
      process.kill = (pid, signal) => {
        if (pid !== stub.pid) return kill.call(process, pid, signal);
        kill.call(process, pid, 'SIGKILL');
        throw Object.assign(new Error(`kill ESRCH`), { code: 'ESRCH' });
      };
      assert.doesNotThrow(() => s.cleanup());
      process.kill = kill;
      assert.equal(existsSync(s.home), false);
      await until(() => !running(stub.pid), 'the stub to stop after cleanup', 10000);
      await within(p.done, 'the script to exit after cleanup');
    } finally {
      process.kill = kill;
      s.cleanup();
      if (stub) stopIf(stub.pid, (argv) => argv.join('\0') === stub.argv);
    }
  },
);

test('S4 and N4: videos need a known feature, and are checked and copied before any suite runs', () => {
  const s = setup();
  try {
    const video = join(s.home, 'tab one.webm');
    writeFileSync(video, Buffer.from([0, 1, 2, 3]));
    const big = join(s.home, 'big.webm');
    writeFileSync(big, '');
    truncateSync(big, 120 * 1024 * 1024);
    symlinkSync(big, join(s.home, 'link.webm'));
    const halves = [1, 2].map((i) => join(s.home, `half${i}.mp4`));
    for (const h of halves) {
      writeFileSync(h, '');
      truncateSync(h, 71 * 1024 * 1024);
    }
    mkdirSync(join(s.home, 'dir.webm'));
    writeFileSync(join(s.home, '.webm'), 'x');
    const [one] = realFeatures;
    for (const [args, why] of [
      [['--video', video], /--video needs a --feature before it/],
      [
        ['--feature', 'No such feature here', '--video', video],
        /"No such feature here" is not a value of FEATURES in packages\/config\/allure\/index\.js[\s\S]*adds its row to that map first/,
      ],
      [['--feature', one], /has no --video after it/],
      [['--feature', one, '--video', 'tab.webm'], /absolute \.webm or \.mp4 path/],
      [['--feature', one, '--video', join(s.home, 'x.mov')], /absolute \.webm or \.mp4 path/],
      [['--feature', one, '--video', join(s.home, '.webm')], /a file name before the extension/],
      [['--feature', one, '--video', join(s.home, 'dir.webm')], /not a regular file/],
      [['--feature', one, '--video', join(s.home, 'link.webm')], /must be under 100 MiB/],
      [
        ['--feature', one, '--video', halves[0], '--video', halves[1]],
        /videos together must be under 140 MiB, to leave room for the results/,
      ],
    ]) {
      const r = s.run(args);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stderr, why);
      assert.deepEqual(s.calls(), [], args.join(' '));
    }
    assert.deepEqual(readdirSync(s.parent), []);
  } finally {
    s.cleanup();
  }
});

test('S4: the recording time comes from the run, not from the date command', () => {
  const s = setup();
  try {
    s.write(join(s.bin, 'date'), '#!/usr/bin/env bash\necho 9999999999999\n', 0o700);
    const video = join(s.home, 'a.webm');
    writeFileSync(video, Buffer.from(video));
    const began = Date.now();
    const r = s.run(['--selftest', '--feature', realFeatures[0], '--video', video]);
    assert.equal(r.status, 0, r.out);
    const [x] = results(join(s.state, 'sent')).filter((y) => y.attachments?.length);
    const now = Date.now();
    assert.ok(x.start >= began, `start ${x.start} is before the test began ${began}`);
    assert.ok(x.stop >= x.start, `stop ${x.stop} is before start ${x.start}`);
    assert.ok(x.stop <= now, `stop ${x.stop} is after now ${now}`);
  } finally {
    s.cleanup();
  }
});
test('S4: one recording result per feature, with no status, its own historyId and the given feature', () => {
  const s = setup({ plan: { web: { code: 1, results: [{ name: 'w', status: 'failed' }] } } });
  try {
    const videos = ['a.webm', 'b.mp4', 'c.webm'].map((n) => join(s.home, n));
    for (const v of videos) {
      writeFileSync(v, Buffer.from(v));
      utimesSync(v, new Date(2020, 0, 1), new Date(2020, 0, 1));
    }
    const began = Date.now();
    const [f1, f2] = realFeatures;
    const r = s.run([
      '--feature',
      f1,
      '--video',
      videos[0],
      '--video',
      videos[1],
      '--feature',
      f2,
      '--video',
      videos[2],
    ]);
    assert.equal(r.status, 1, r.out);
    const sent = join(s.state, 'sent');
    const recs = results(sent).filter((x) => x.attachments?.length);
    assert.equal(recs.length, 2);
    const [r1, r2] = [f1, f2].map((f) =>
      recs.find((x) => x.labels.find((l) => l.name === 'feature').value === f),
    );
    assert.equal(r1.attachments.length, 2);
    assert.equal(r2.attachments.length, 1);
    assert.notEqual(r1.historyId, r2.historyId);
    for (const x of [r1, r2]) {
      assert.equal('status' in x, false);
      assert.equal(x.name, 'Recording attached; the scenario is not judged here');
      assert.equal(x.labels.find((l) => l.name === 'story').value, 'Live scenario recording');
      assert.equal(x.labels.find((l) => l.name === 'suite').value, 'Live scenario recordings');
      const now = Date.now();
      assert.ok(
        x.start >= began,
        `the run time: start ${x.start} is before the test began ${began}`,
      );
      assert.ok(x.stop >= x.start, `the run time: stop ${x.stop} is before start ${x.start}`);
      assert.ok(x.stop <= now, `the run time: stop ${x.stop} is after now ${now}`);
      for (const a of x.attachments) assert.ok(existsSync(join(sent, a.source)));
    }
    assert.deepEqual(
      r1.attachments.map((a) => a.name),
      ['a.webm', 'b.mp4'],
    );
    assert.deepEqual(readFileSync(join(sent, r2.attachments[0].source)), readFileSync(videos[2]));
  } finally {
    s.cleanup();
  }
});
