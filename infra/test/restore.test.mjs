import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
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
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const repo = resolve(import.meta.dirname, '../..');
const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const OLD_ROWS = 'orders 1\norders 2\nusers 1\n';
const DUMP = 'PGDMP\norders 7\norders 8\norders 9\nusers 5\nusers 6\nEND\n';

const STAND_IN = `#!/usr/bin/env bash
db="$0.db"
args="\${*:6}"
sql="\${*: -1}"
printf '%s\\n' "$args" >> "$0.calls"
if [[ $args == "ps --status running --services" ]]; then
  printf '%s\\n' \${STAND_IN_RUNNING-db}
  exit 0
fi
[[ $args =~ \\ -d\\ ([a-z0-9_]+)\\  ]] && in=\${BASH_REMATCH[1]}
if [[ -n \${STAND_IN_APPEAR_ON-} && $sql == *"\${STAND_IN_APPEAR_ON%:*}"* ]]; then
  : > "$db/\${STAND_IN_APPEAR_ON##*:}"
fi
if [[ -n \${STAND_IN_SLOW_ON-} && $sql == *"$STAND_IN_SLOW_ON"* ]]; then
  node -e "process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143)); require('node:fs').writeFileSync(process.argv[1], ''); setTimeout(() => process.exit(0), 2000);" "$0.slow" || exit $?
fi
if [[ -n \${STAND_IN_EMPTY_ON-} && $sql == *"\${STAND_IN_EMPTY_ON%:*}"* ]]; then
  emptied=$(( $(cat "$0.emptied" 2>/dev/null || echo 0) + 1 ))
  echo "$emptied" > "$0.emptied"
  if [[ $emptied == "\${STAND_IN_EMPTY_ON##*:}" ]]; then
    echo
    exit 0
  fi
fi
if [[ -n \${STAND_IN_FAIL_ON-} && $sql == *"\${STAND_IN_FAIL_ON%:*}"* ]]; then
  seen=$(( $(cat "$0.seen" 2>/dev/null || echo 0) + 1 ))
  echo "$seen" > "$0.seen"
  if [[ $seen == "\${STAND_IN_FAIL_ON##*:}" ]]; then
    echo "ERROR:  stand-in refused this statement" >&2
    exit 1
  fi
fi
if [[ ! -f $db/$in ]]; then
  echo "connection to database \\"$in\\" failed" >&2
  exit 2
fi
if [[ $args == "exec -T db pg_restore "* ]]; then
  echo "stand-in wrote"
  IFS= read -r first
  if [[ $first != PGDMP ]]; then
    echo "pg_restore: error: input file does not appear to be a valid archive" >&2
    exit 1
  fi
  n=0
  last=
  while IFS= read -r line; do
    last=$line
    [[ $line == END ]] && break
    printf '%s\\n' "$line" >> "$db/$in"
    n=$((n + 1))
    [[ $n == "\${STAND_IN_HANG_AFTER-}" ]] && : > "$0.loading" && sleep 60
  done
  if [[ $last != END ]]; then
    echo "pg_restore: error: could not read from input file: end of file" >&2
    exit 1
  fi
  exit 0
fi
case $sql in
  *"FROM pg_stat_activity"*)
    counted=$(( $(cat "$0.counted" 2>/dev/null || echo 0) + 1 ))
    echo "$counted" > "$0.counted"
    if ((counted >= \${STAND_IN_SESSIONS_FROM:-1})); then echo "\${STAND_IN_SESSIONS:-0}"; else echo 0; fi
    ;;
  *"FROM pg_database WHERE datname = '"*)
    name=\${sql#*datname = \\'}
    [[ -f $db/\${name%\\'} ]] && echo 1 || echo 0
    ;;
  *"FROM pg_tables"*) cut -d ' ' -f 1 "$db/$in" | sort -u | grep -c . ;;
  *"DROP DATABASE"*)
    echo "stand-in wrote"
    [[ $sql =~ \\"([a-z0-9_]+)\\" ]] && rm -f "$db/\${BASH_REMATCH[1]}"
    ;;
  *"CREATE DATABASE"*)
    echo "stand-in wrote"
    [[ $sql =~ \\"([a-z0-9_]+)\\" ]] && : > "$db/\${BASH_REMATCH[1]}"
    ;;
  *"RENAME TO"*)
    moves=()
    while [[ $sql =~ ALTER\\ DATABASE\\ \\"([a-z0-9_]+)\\"\\ RENAME\\ TO\\ \\"([a-z0-9_]+)\\"(.*) ]]; do
      moves+=("\${BASH_REMATCH[1]}" "\${BASH_REMATCH[2]}")
      sql=\${BASH_REMATCH[3]}
    done
    names=" $(ls "$db" | tr '\\n' ' ')"
    for ((i = 0; i < \${#moves[@]}; i += 2)); do
      if [[ $names == *" \${moves[i+1]} "* ]]; then
        echo "ERROR:  database \\"\${moves[i+1]}\\" already exists" >&2
        exit 1
      fi
      names="\${names/ \${moves[i]} / } \${moves[i+1]} "
    done
    echo "stand-in wrote"
    for ((i = 0; i < \${#moves[@]}; i += 2)); do mv "$db/\${moves[i]}" "$db/\${moves[i+1]}"; done
    ;;
esac
exit 0
`;

function checkout({ current = 'v1.4.0', databases = {}, dump = DUMP } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'restore-test-'));
  made.push(dir);
  mkdirSync(join(dir, 'infra'));
  mkdirSync(join(dir, 'scripts/docker.sh.db'), { recursive: true });
  cpSync(join(repo, 'infra/restore.sh'), join(dir, 'infra/restore.sh'));
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  for (const [name, rows] of Object.entries({ postgres: '', ...databases }))
    writeFileSync(join(dir, 'scripts/docker.sh.db', name), rows);
  if (current) writeFileSync(join(dir, 'infra/.current'), `${current}\n`);
  writeFileSync(join(dir, 'poke.dump'), dump);
  return dir;
}

const environment = (standIn) => ({
  PATH: process.env.PATH,
  ...Object.fromEntries(
    Object.entries(standIn).map(([name, value]) => [`STAND_IN_${name.toUpperCase()}`, value]),
  ),
});

function stateOf(dir, run) {
  const calls = existsSync(join(dir, 'scripts/docker.sh.calls'))
    ? readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8').trim().split('\n')
    : [];
  const databases = Object.fromEntries(
    readdirSync(join(dir, 'scripts/docker.sh.db'))
      .filter((name) => name !== 'postgres')
      .map((name) => [
        name.replace(/_before_\d{14}$/, '_before_<stamp>'),
        readFileSync(join(dir, 'scripts/docker.sh.db', name), 'utf8'),
      ]),
  );
  return {
    ...run,
    stdout: run.stdout.replaceAll(dir, '<checkout>').replace(/_before_\d{14}/g, '_before_<stamp>'),
    stderr: run.stderr.replaceAll(dir, '<checkout>'),
    calls,
    databases,
    writes: calls
      .filter((call) => /DROP DATABASE|CREATE DATABASE|RENAME TO|pg_restore/.test(call))
      .map((call) => call.replace(/_before_\d{14}/g, '_before_<stamp>')),
  };
}

function restore(args, { standIn = {}, ...made } = {}) {
  const dir = checkout(made);
  const run = spawnSync('bash', [join(dir, 'infra/restore.sh'), ...args, join(dir, 'poke.dump')], {
    encoding: 'utf8',
    env: environment(standIn),
  });
  return stateOf(dir, run);
}

const lastLine = (text) => text.trim().split('\n').at(-1);
const UNCHANGED_POKE =
  'restore: database poke of compose project poke-life is unchanged: it holds what it held before';
const UNANSWERED_POKE =
  'restore: the database server did not answer, so nothing was written and database poke of compose project poke-life is unchanged; run this again once it answers';

describe('infra/restore.sh', () => {
  it('refuses a database that holds data unless --force is passed, and writes nothing', () => {
    const run = restore([], { databases: { poke_restore: OLD_ROWS } });
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /^restore: database poke_restore holds 2 tables; pass --force to replace it$/m,
    );
    assert.deepEqual(run.writes, []);
    assert.deepEqual(run.databases, { poke_restore: OLD_ROWS });
  });

  it('with --force, loads the dump into a scratch database first, then swaps it in and keeps the old one', () => {
    const run = restore(['--force'], { databases: { poke_restore: OLD_ROWS } });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(
      run.writes.map(
        (call) => /DROP .*|CREATE .*|BEGIN.*|ALTER .*|pg_restore -U poke -d \w+/.exec(call)?.[0],
      ),
      [
        'DROP DATABASE IF EXISTS "poke_restore_incoming" WITH (FORCE)',
        'CREATE DATABASE "poke_restore_incoming"',
        'pg_restore -U poke -d poke_restore_incoming',
        'BEGIN; ALTER DATABASE "poke_restore" RENAME TO "poke_restore_before_<stamp>"; ALTER DATABASE "poke_restore_incoming" RENAME TO "poke_restore"; COMMIT;',
      ],
    );
    assert.deepEqual(run.databases, {
      poke_restore: 'orders 7\norders 8\norders 9\nusers 5\nusers 6\n',
      'poke_restore_before_<stamp>': OLD_ROWS,
    });
    assert.match(
      run.stdout,
      /^restore: the data poke_restore held before is kept as poke_restore_before_<stamp>; once the site checks out, drop it: scripts\/docker\.sh compose -p poke-life -f infra\/compose\.prod\.yml exec -T db psql -U poke -d postgres -c 'DROP DATABASE "poke_restore_before_<stamp>"'$/m,
    );
    assert.equal(
      lastLine(run.stdout),
      'restore: database poke_restore of compose project poke-life now holds <checkout>/poke.dump',
    );
  });

  it('says which database of which project it is about to write, before it writes', () => {
    const run = restore([]);
    assert.equal(run.status, 0, run.stderr);
    assert.match(
      run.stdout,
      /^restore: about to write <checkout>\/poke\.dump into database poke_restore of compose project poke-life\nstand-in wrote\n/,
    );
  });

  it('writes a scratch database by default, never the production one', () => {
    const run = restore([], { databases: { poke: OLD_ROWS } });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.databases.poke, OLD_ROWS);
    assert.ok(!run.calls.some((call) => / -d poke( |$)|"poke"/.test(call)));
    assert.equal(
      lastLine(run.stdout),
      'restore: database poke_restore of compose project poke-life now holds <checkout>/poke.dump',
    );
  });

  it('refuses the production database while the API runs on it, even with --force', () => {
    const run = restore(['--force', '--database', 'poke'], {
      databases: { poke: OLD_ROWS },
      standIn: { running: 'api db' },
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^restore: the API is running on poke; stop it first: /m);
    assert.deepEqual(run.writes, []);
  });

  for (const [what, dump, standIn] of [
    ['a file that is not a dump', 'not a dump\n', {}],
    ['a truncated dump', 'PGDMP\norders 7\norders 8\n', {}],
    ['a dump that holds no tables', 'PGDMP\nEND\n', {}],
  ])
    it(`leaves the live database as it was on ${what}, and says so last`, () => {
      const run = restore(['--force', '--database', 'poke'], {
        databases: { poke: OLD_ROWS },
        dump,
        standIn,
      });
      assert.notEqual(run.status, 0);
      assert.deepEqual(run.databases, { poke: OLD_ROWS });
      assert.equal(lastLine(run.stderr), UNCHANGED_POKE);
    });

  it('leaves the live database as it was when it is interrupted during the load, and says so last', async () => {
    const dir = checkout({ databases: { poke: OLD_ROWS } });
    const child = spawn(
      'bash',
      [join(dir, 'infra/restore.sh'), '--force', '--database', 'poke', join(dir, 'poke.dump')],
      {
        detached: true,
        env: environment({ hang_after: '2' }),
      },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    const ended = new Promise((done) =>
      child.on('close', (status, signal) => done({ status, signal })),
    );
    for (let waited = 0; !existsSync(join(dir, 'scripts/docker.sh.loading')); waited += 50) {
      assert.ok(waited < 10_000, 'the load never started');
      await sleep(50);
    }
    process.kill(-child.pid, 'SIGINT');
    const { status } = await ended;
    const run = stateOf(dir, { status, stdout, stderr });
    assert.notEqual(run.status, 0);
    assert.deepEqual(run.databases, { poke: OLD_ROWS });
    assert.equal(lastLine(run.stderr), UNCHANGED_POKE);
  });

  it('restores into a database that does not exist yet, keeping nothing aside', () => {
    const run = restore(['--database', 'poke_scratch']);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(run.databases, {
      poke_scratch: 'orders 7\norders 8\norders 9\nusers 5\nusers 6\n',
    });
    assert.equal(
      lastLine(run.stdout),
      'restore: database poke_scratch of compose project poke-life now holds <checkout>/poke.dump',
    );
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

  it('refuses, before it writes, while a session is open on the database it would replace', () => {
    const run = restore(['--force', '--database', 'poke'], {
      databases: { poke: OLD_ROWS },
      standIn: { sessions: '1' },
    });
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /^restore: 1 session\(s\) are open on poke, and a rename with a session open is refused; end them first: .*pg_terminate_backend/m,
    );
    assert.deepEqual(run.writes, []);
    assert.deepEqual(run.databases, { poke: OLD_ROWS });
  });

  it('refuses a scratch database left from an earlier run unless --force is passed', () => {
    const left = restore(['--database', 'poke_scratch'], {
      databases: { poke_scratch_incoming: 'orders 1\n' },
    });
    assert.equal(left.status, 1);
    assert.match(
      left.stderr,
      /^restore: database poke_scratch_incoming is left from an earlier run; pass --force to replace it, or drop it: /m,
    );
    assert.deepEqual(left.writes, []);
    const forced = restore(['--force', '--database', 'poke_scratch'], {
      databases: { poke_scratch_incoming: 'orders 1\n' },
    });
    assert.equal(forced.status, 0, forced.stderr);
    assert.deepEqual(forced.databases, {
      poke_scratch: 'orders 7\norders 8\norders 9\nusers 5\nusers 6\n',
    });
  });

  it('says so when it cannot drop its scratch database after a failed load', () => {
    const run = restore(['--force', '--database', 'poke'], {
      databases: { poke: OLD_ROWS },
      dump: 'not a dump\n',
      standIn: { fail_on: 'DROP DATABASE IF EXISTS "poke_incoming":2' },
    });
    assert.notEqual(run.status, 0);
    assert.match(
      run.stderr,
      /^restore: the scratch database poke_incoming could not be dropped; drop it: scripts\/docker\.sh compose -p poke-life -f infra\/compose\.prod\.yml exec -T db psql -U poke -d postgres -c 'DROP DATABASE "poke_incoming" WITH \(FORCE\)'$/m,
    );
    assert.equal(lastLine(run.stderr), UNCHANGED_POKE);
    assert.equal(run.databases.poke, OLD_ROWS);
  });

  for (const second of ['SIGINT', 'SIGTERM'])
    it(`ends on the line that says the dump is in, and exits 0, when an interrupt lands after the swap and a ${second} follows`, async () => {
      const dir = checkout({ databases: { poke: OLD_ROWS } });
      const child = spawn(
        'bash',
        [join(dir, 'infra/restore.sh'), '--force', '--database', 'poke', join(dir, 'poke.dump')],
        {
          detached: true,
          env: environment({ slow_on: "datname = 'poke_before_" }),
        },
      );
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => (stderr += chunk));
      const ended = new Promise((done) => child.on('close', (status) => done(status)));
      for (let waited = 0; !existsSync(join(dir, 'scripts/docker.sh.slow')); waited += 50) {
        assert.ok(waited < 10_000, 'the report never asked');
        await sleep(50);
      }
      process.kill(-child.pid, 'SIGINT');
      await sleep(200);
      process.kill(-child.pid, second);
      const status = await ended;
      const run = stateOf(dir, { status, stdout, stderr });
      assert.equal(run.status, 0, run.stderr);
      assert.equal(run.databases.poke, 'orders 7\norders 8\norders 9\nusers 5\nusers 6\n');
      assert.equal(
        lastLine(run.stdout),
        'restore: database poke of compose project poke-life now holds <checkout>/poke.dump',
      );
    });

  it('says it cannot tell, and drops nothing, when it cannot ask Postgres after the swap', () => {
    const run = restore(['--force', '--database', 'poke'], {
      databases: { poke: OLD_ROWS },
      standIn: { fail_on: "datname = 'poke_before_:1" },
    });
    assert.equal(run.status, 1);
    assert.equal(
      lastLine(run.stderr),
      "restore: cannot tell whether database poke of compose project poke-life changed; list the databases: scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c '\\l'",
    );
    assert.ok(!run.stderr.includes('unchanged'));
    assert.match(run.writes.at(-1) ?? '', /RENAME TO "poke"; COMMIT;$/);
    assert.equal(run.databases.poke, 'orders 7\norders 8\norders 9\nusers 5\nusers 6\n');
  });

  it('refuses a database name longer than 41 characters, which its scratch and kept names would outgrow', () => {
    const run = restore(['--database', 'a'.repeat(42)]);
    assert.equal(run.status, 1);
    assert.match(
      run.stderr,
      /is not a database name of at most 41 lower-case letters, digits and _$/m,
    );
    assert.deepEqual(run.calls, []);
  });
  for (const [what, failOn] of [
    ['the first existence query', "datname = 'poke':1"],
    ['the table count', 'FROM pg_tables:1'],
    ['the session count', 'FROM pg_stat_activity:1'],
  ])
    it(`stops before it writes, says the database did not answer, and never says the dump is in, when ${what} fails once`, () => {
      const run = restore(['--force', '--database', 'poke'], {
        databases: { poke: OLD_ROWS },
        standIn: { fail_on: failOn },
      });
      assert.equal(run.status, 1);
      assert.deepEqual(run.writes, []);
      assert.deepEqual(run.databases, { poke: OLD_ROWS });
      assert.ok(!run.stdout.includes('now holds'));
      assert.equal(lastLine(run.stderr), UNANSWERED_POKE);
    });

  it('stops before it writes, and says the database did not answer, when a count is answered with an empty line', () => {
    const run = restore(['--force', '--database', 'poke'], {
      databases: { poke: OLD_ROWS },
      standIn: { empty_on: "datname = 'poke':1" },
    });
    assert.equal(run.status, 1);
    assert.deepEqual(run.writes, []);
    assert.deepEqual(run.databases, { poke: OLD_ROWS });
    assert.equal(lastLine(run.stderr), UNANSWERED_POKE);
  });

  it('never says the dump is in, nor exits 0, when the rename fails and the scratch database is left beside the database', () => {
    const run = restore(['--database', 'poke_new'], {
      standIn: { appear_on: 'FROM pg_tables:poke_new' },
    });
    assert.notEqual(run.status, 0);
    assert.ok(!run.stdout.includes('now holds'));
    assert.match(run.stderr, /^ERROR: {2}database "poke_new" already exists$/m);
    assert.deepEqual(run.databases, { poke_new: '' });
    assert.equal(
      lastLine(run.stderr),
      'restore: database poke_new of compose project poke-life is unchanged: it holds what it held before',
    );
  });

  it('refuses at the second session check, just before the swap, a session opened during the load', () => {
    const run = restore(['--force', '--database', 'poke'], {
      databases: { poke: OLD_ROWS },
      standIn: { sessions: '1', sessions_from: '2' },
    });
    assert.equal(run.status, 1);
    assert.deepEqual(run.databases, { poke: OLD_ROWS });
    assert.ok(!run.writes.some((write) => write.includes('RENAME TO')));
    assert.match(
      run.stderr,
      /^restore: 1 session\(s\) are open on poke, and a rename with a session open is refused; /m,
    );
    assert.equal(lastLine(run.stderr), UNCHANGED_POKE);
  });
});
