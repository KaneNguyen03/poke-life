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
    return p;
  };
  const runDir = (out) => /allure-run: results (\S+) \(outside/.exec(out)?.[1];
  const cleanup = () => rmSync(home, { recursive: true, force: true });
  return { home, state, bin, parent, write, read, calls, run, start, runDir, cleanup };
}

const until = async (check, ms = 60000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50)))
    if (check()) return;
  throw new Error('timed out');
};
const stat = (pid) => {
  try {
    const text = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const [state, ppid] = text.slice(text.lastIndexOf(') ') + 2).split(' ');
    return { state, ppid: Number(ppid) };
  } catch {
    return null;
  }
};
const running = (pid) => !['Z', 'X', undefined].includes(stat(pid)?.state);
const children = (pid) =>
  readdirSync('/proc')
    .filter((d) => /^\d+$/.test(d) && stat(d)?.ppid === pid)
    .map((d) => {
      try {
        return { pid: Number(d), argv: readFileSync(`/proc/${d}/cmdline`, 'utf8').split('\0') };
      } catch {
        return { pid: Number(d), argv: [] };
      }
    });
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

const STALL = (tool, match) => `#!/usr/bin/env bash
if [ "$*" = ${JSON.stringify(match)} ]; then
  echo $$ > "$STUB_STATE/in-began"
  sleep 3
fi
exec ${tool} "$@"
`;
const windowTool = process.env.PROBE_WINDOW;
const stall = (s) => {
  if (windowTool === 'node')
    s.write(join(s.bin, 'node'), STALL(process.execPath, "-e process.stdout.write(String(Date.now()))"), 0o700);
  else s.write(join(s.bin, 'date'), STALL('/usr/bin/date', '+%s%3N'), 0o700);
};
for (const [how, signal] of [
  ['script', 'SIGTERM'],
  ['group', 'SIGTERM'],
  ['group', 'SIGINT'],
  ['group', 'SIGHUP'],
]) {
  test(`P3: ${signal} to the ${how} while the run start is read (${windowTool})`, async () => {
    const s = setup();
    try {
      stall(s);
      const p = s.start();
      await until(() => s.read('in-began'));
      const reader = Number(s.read('in-began'));
      process.kill(how === 'group' ? -p.child.pid : p.child.pid, signal);
      const end = await p.done;
      const run = s.runDir(p.out);
      console.log(
        JSON.stringify({
          how,
          signal,
          code: end.code,
          calls: s.calls().map((c) => c.step),
          containers: s.read('containers'),
          volumes: s.read('volumes'),
          runKept: run ? existsSync(run) : null,
          runContents: run && existsSync(run) ? readdirSync(run) : null,
          readerRunning: running(reader),
          lastLine: p.out.trim().split('\n').at(-1),
        }),
      );
      assert.ok(end.code !== 0);
      assert.deepEqual(s.calls().map((c) => c.step), ['destroy']);
    } finally {
      s.cleanup();
    }
  });
}
test('P4: which date calls the script makes during the S4 date-stub case', () => {
  const s = setup();
  try {
    s.write(
      join(s.bin, 'date'),
      `#!/usr/bin/env bash\necho "$*" >> "$STUB_STATE/date-calls"\necho 9999999999999\n`,
      0o700,
    );
    const video = join(s.home, 'a.webm');
    writeFileSync(video, Buffer.from(video));
    const r = s.run(['--selftest', '--feature', realFeatures[0], '--video', video]);
    console.log(JSON.stringify({ status: r.status, dateCalls: s.read('date-calls') }));
  } finally {
    s.cleanup();
  }
});
test('P5: a signal case whose wait times out leaves the script running after its stubs are gone', async () => {
  const s = setup();
  const p = (() => {
    s.write(join(s.state, 'load'), '4.01');
    return s.start();
  })();
  await until(() => p.out.includes('host busy') && napping(p.child.pid));
  const pid = p.child.pid;
  s.cleanup();
  const t0 = Date.now();
  const res = await Promise.race([p.done, new Promise((r) => setTimeout(() => r('still running after 40 s'), 40000))]);
  console.log(JSON.stringify({ pid, after: Date.now() - t0, result: res, lastLines: p.out.trim().split('\n').slice(-4) }));
  try { process.kill(-pid, 'SIGKILL'); } catch {}
});
