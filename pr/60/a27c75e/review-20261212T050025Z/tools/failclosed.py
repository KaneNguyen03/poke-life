import json, os, shutil, signal, stat, subprocess, time
from lib import *

LOG = S / 'logs/fail-closed.txt'
ROWS = []
STUBS = S / 'stubs'
REAL = shutil.which('gitleaks')
NODE_DIR = os.path.dirname(shutil.which('node'))


def stub(name, body):
    d = STUBS / name
    d.mkdir(parents=True, exist_ok=True)
    f = d / ('mkdir' if name.startswith('mkdir') else 'gitleaks')
    f.write_text('#!/usr/bin/env bash\n' + body)
    f.chmod(0o755)
    return d


def tip():
    return git_remote('rev-parse', '-q', '--verify', 'qa-logs')[1].strip()


def leftovers(tmpdir):
    return sorted(p.name for p in Path(tmpdir).iterdir()) if tmpdir and Path(tmpdir).exists() else []


def case(name, src, env_extra=None, path_prefix=None, path=None, qa=None, timeout=900, remote=None, wrap=None):
    tmpdir = PROBE / 'fc-tmp' / name
    tmpdir.mkdir(parents=True)
    env = base_env(TMPDIR=str(tmpdir), REAL_GITLEAKS=REAL, STUB_STATE=str(tmpdir.parent / (name + '.state')))
    if remote:
        env['QA_LOGS_REMOTE'] = remote
    env.update(env_extra or {})
    if path:
        env['PATH'] = path
    elif path_prefix:
        env['PATH'] = str(path_prefix) + ':' + env['PATH']
    before = tip()
    dest = next_dest('fix')
    cmd = ['bash', str((Path(qa) if qa else QA['head']) / 'save-log.sh'), str(src), dest]
    if wrap:
        cmd = wrap + cmd
    t0 = time.monotonic()
    p = subprocess.run(cmd, cwd=str(CLONE), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout)
    out = p.stdout.decode(errors='replace')
    toks = tokens()
    row = {'case': name, 'exit': p.returncode, 'seconds': round(time.monotonic() - t0, 2),
           'remote_unchanged': tip() == before, **saved_state(dest, toks),
           'temp_left': len(leftovers(tmpdir)), 'longest_token_part_printed': longest_part(out, toks), 'out': mask(out)}
    ROWS.append(dict(row))
    record(LOG, name, [row])
    print(name, row['exit'], row['remote_unchanged'], row['token_saved'], row['temp_left'], flush=True)
    return tmpdir


def src(name, files):
    d = PROBE / ('fc-src-' + name)
    d.mkdir()
    for k, v in files.items():
        (d / k).write_text(v)
    return d


clean = src('clean', {'a.txt': 'clean log\n', 'b.txt': 'second clean log\n', 'c.txt': 'third\n'})
withtok = src('withtok', {'a.txt': 'clean log\n', 'b.txt': 'clean\n', 'c.txt': 'token ' + fake_token() + '\n', 'd.txt': 'clean\n'})
big = PROBE / 'fc-src-big'
big.mkdir()
with open(big / 'big.txt', 'w') as f:
    for i in range(400000):
        f.write(f'line {i:08d} of a long clean test log with ordinary words in it\n')

case('baseline-clean', clean)
case('baseline-token', withtok)
case('gitleaks-missing', clean, path=NODE_DIR + ':/usr/bin:/bin')
case('gitleaks-killed', big, path_prefix=stub('killed', 'set -m\n"$REAL_GITLEAKS" "$@" & pid=$!\nsleep 0.3\nkill -KILL "$pid"\nwait "$pid"\nexit $?\n'))
case('gitleaks-exit2-no-report', clean, path_prefix=stub('exit2', 'exit 2\n'))
for label, content in [('empty', ''), ('object', '{}'), ('null', 'null'), ('array-empty', '[]'), ('garbage', 'not json'),
                       ('dot-slash', None), ('missing-fields', '[{"RuleID":"x"}]')]:
    if content is None:
        body = ('while [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done\n'
                'sep=; { printf "["; for f in */*; do n=$(grep -c "" "$f"); printf \'%s{"RuleID":"save-log-read-mark","File":"./%s","StartLine":%s}\' "$sep" "$f" "$n"; sep=,; done; printf "]"; } > "$r"\nexit 1\n')
    else:
        body = 'while [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done\nprintf %s ' + json.dumps(content) + ' > "$r"\nexit 1\n'
    case('report-' + label, clean, path_prefix=stub('report-' + label, body))
case('report-cut', clean, path_prefix=stub('cut', 'args=("$@")\nwhile [ $# -gt 0 ]; do [ "$1" = --report-path ] && r="$2"; shift; done\n"$REAL_GITLEAKS" "${args[@]}"; c=$?\ns=$(stat -c %s "$r"); truncate -s $((s / 2)) "$r"\nexit $c\n'))
case('report-cut-token', withtok, path_prefix=STUBS / 'cut')
case('gitleaks-hang', clean, path_prefix=stub('hang', 'echo $$ > "$STUB_STATE"\nexec sleep 600\n'), wrap=['timeout', '-s', 'TERM', '200'], timeout=260)
hang_pid = (PROBE / 'fc-tmp' / 'gitleaks-hang.state').read_text().strip()
alive = subprocess.run(['ps', '-o', 'pid=,comm=', '-p', hang_pid], stdout=subprocess.PIPE).stdout.decode().strip()
with open(LOG, 'a') as f:
    f.write(f'after gitleaks-hang: the stub gitleaks (exact pid from its own state file) still running: {bool(alive)}\n')
if alive:
    os.kill(int(hang_pid), signal.SIGKILL)
crash = S / 'mut' / 'checker-crash'
shutil.copytree(QA['head'], crash)
(crash / 'scan-check.mjs').write_text("throw new Error('checker crash');\n")
case('checker-crash', clean, qa=crash)
killed = S / 'mut' / 'checker-killed'
shutil.copytree(QA['head'], killed)
(killed / 'scan-check.mjs').write_text("process.kill(process.pid, 'SIGKILL');\n")
case('checker-killed', clean, qa=killed)
ro = PROBE / 'fc-readonly-tmp'
ro.mkdir()
ro.chmod(0o555)
case('tmpdir-readonly', clean, env_extra={'TMPDIR': str(ro)})
ro.chmod(0o755)
case('scan-folder-readonly', withtok, path_prefix=stub('mkdir-readonly',
     'if [ $# = 2 ] && [ "$(basename "$1")" = 0 ] && [ "$(basename "$2")" = 1 ]; then /bin/mkdir "$@" && chmod 555 "$(dirname "$1")"; exit $?; fi\nexec /bin/mkdir "$@"\n'))
for p in sorted((PROBE / 'fc-tmp' / 'scan-folder-readonly').iterdir()):
    if p.is_dir():
        p.chmod(0o755)
single = src('single-token', {'c.txt': 'token ' + fake_token() + '\n'})
case('one-copy-not-made', single, path_prefix=stub('mkdir-one',
     'case "$1" in */tmp.*/2) echo "mkdir: cannot create directory: No space left on device (simulated)" >&2; exit 1 ;; esac\nexec /bin/mkdir "$@"\n'))
case('push-fails-not-a-repo', clean, remote=str(PROBE / 'no-such-remote.git'))
hook_remote = PROBE / 'reject-remote.git'
subprocess.run(['git', 'clone', '-q', '--bare', str(REMOTE), str(hook_remote)])
(hook_remote / 'hooks/pre-receive').write_text('#!/bin/sh\necho "rejected by a test hook" >&2\nexit 1\n')
(hook_remote / 'hooks/pre-receive').chmod(0o755)
case('push-rejected-by-hook', clean, remote=str(hook_remote))
fast = S / 'mut' / 'head-limit5'
if not fast.exists():
    shutil.copytree(QA['head'], fast)
    t = (fast / 'save-log.sh').read_text()
    assert t.count('scan_limit=120\n') == 1
    (fast / 'save-log.sh').write_text(t.replace('scan_limit=120\n', 'scan_limit=5\n'))
case('gitleaks-hang-limit-5', clean, path_prefix=stub('hang5', 'exec sleep 600\n'), qa=fast)
case('gitleaks-ignores-term-limit-5', clean, path_prefix=stub('deaf5', 'trap "" TERM\nexec sleep 600\n'), qa=fast)
(S / 'logs/fail-closed.json').write_text(json.dumps([{k: v for k, v in r.items() if k != 'out'} for r in ROWS], indent=2) + '\n')
