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
const stopStub = (pid, npm) => {
  if (pid > 0 && running(pid) && cmdline(pid).includes(npm)) process.kill(pid, 'SIGKILL');
};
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


const sleepMs = (ms) => new Promise((r) => setTimeout(() => r('still running after ' + ms + ' ms'), ms));
const guardCalls = () => {
  const f = join(process.env.GUARD, 'calls');
  return existsSync(f) ? readFileSync(f, 'utf8') : '';
};
const report = (name, data) =>
  writeFileSync(join(process.env.PROBE_OUT, name + '.json'), JSON.stringify(data, null, 1));
for (const [name, plan, load, ready] of [
  ['R2a-load-gate', {}, '4.01', (s, p) => p.out.includes('host busy') && napping(p.child.pid)],
  [
    'R2b-hung-reset',
    { reset: { hang: true } },
    '0.50',
    (s, p) => s.read('hanging-reset') && p.out.includes('stub reset'),
  ],
]) {
  test(`${name}: what a timed-out signal case leaves after its finally`, async () => {
    const s = setup({ plan });
    let pid, stub, kids;
    try {
      s.write(join(s.state, 'load'), load);
      writeFileSync(join(process.env.GUARD, 'calls'), '');
      const p = s.start();
      await until(() => ready(s, p));
      pid = p.child.pid;
      kids = children(pid).map((c) => c.pid);
      stub = Number(s.read('hanging-reset')) || null;
      s.cleanup();
      const t0 = Date.now();
      const res = await Promise.race([p.done, sleepMs(25000)]);
      await sleepMs(1000);
      report(name, {
        afterMs: Date.now() - t0,
        script: res,
        scriptRunning: running(pid),
        childrenSeenBeforeCleanup: kids.length,
        childrenRunning: kids.filter(running).length,
        stubRunning: stub ? running(stub) : null,
        guardCallsAfterCleanup: guardCalls(),
      });
    } finally {
      const left = [pid, ...(kids ?? []), stub].filter((x) => x && running(x));
      if (left.length) report(name + '-killed', { killedByProbe: left.length });
      if (pid && running(pid)) process.kill(-pid, 'SIGKILL');
      for (const x of [...(kids ?? []), stub]) if (x && running(x)) process.kill(x, 'SIGKILL');
    }
  });
}
