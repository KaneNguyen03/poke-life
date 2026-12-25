"""Drive infra/restore.sh in a real pseudo-terminal, signal it at a phase, and record what it left.

usage: python3 -I restore_driver.py <label> <phase> <kind> [script]
  phase: checks | load | swap | report | none
  kind:  INT | INT+INT | INT+TERM | TERM | HUP | none
"""
import ctypes, os, pty, re, select, signal, subprocess, sys, time

S = '<S>'
CLONE = f'{S}/clone'
DUMP = sorted(f for f in os.listdir(f'{S}/dumps') if f.endswith('.dump'))[-1]
DUMP = f'{S}/dumps/{DUMP}'
label, phase, kind = sys.argv[1:4]
script = sys.argv[4] if len(sys.argv) > 4 else 'infra/restore.sh'
P = ['scripts/docker.sh', 'compose', '-p', 'poke-life-rehearsal', '-f', 'infra/compose.prod.yml', 'exec', '-T', 'db',
     'psql', '-U', 'poke', '-qtA']


def sql(db, q):
    r = subprocess.run(P + ['-d', db, '-c', q], cwd=CLONE, capture_output=True, text=True)
    return r.stdout.strip() or ('ERR ' + r.stderr.strip()[-120:])


def state():
    dbs = sql('postgres', "SELECT string_agg(regexp_replace(datname, '_before_[0-9]+$', '_before_<stamp>'), ' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'poke%'")
    poke = sql('poke', "SELECT (SELECT v FROM qa_state) || ' orders=' || count(*) || ' md5=' || left(md5(string_agg(o::text, ',' ORDER BY o.id)), 12) FROM orders o")
    return dbs, poke


def cmdlines():
    out = []
    for pid in os.listdir('/proc'):
        if not pid.isdigit():
            continue
        try:
            with open(f'/proc/{pid}/cmdline', 'rb') as f:
                out.append(f.read().replace(b'\0', b' ').decode(errors='replace'))
        except OSError:
            pass
    return out


def seen(pattern):
    return any(pattern in c and 'poke-life-rehearsal' in c for c in cmdlines())


libc = ctypes.CDLL(None, use_errno=True)
libc.prctl(36, 1, 0, 0, 0)  # PR_SET_CHILD_SUBREAPER: the script stays our descendant after a hang-up

before = state()
pid, fd = pty.fork()
if pid == 0:
    os.chdir(CLONE)
    env = {'PATH': os.environ['PATH'], 'HOME': f'{S}/home', 'TERM': 'dumb', 'PS1': '$ ', 'LANG': 'C.UTF-8'}
    os.execve('/bin/bash', ['bash', '--norc', '--noprofile', '-i'], env)

buf = b''


def pump(t=0.05):
    global buf
    r, _, _ = select.select([fd], [], [], t)
    if r:
        try:
            buf += os.read(fd, 65536)
        except OSError:
            return False
    return True


time.sleep(0.5)
pump()
os.write(fd, f'{script} --force --database poke {DUMP}\n'.encode())
t0 = time.time()


def restore_pid():
    for p in os.listdir('/proc'):
        if p.isdigit():
            try:
                with open(f'/proc/{p}/cmdline', 'rb') as f:
                    c = f.read().split(b'\0')
                with open(f'/proc/{p}/stat') as f:
                    ppid = int(f.read().rsplit(')', 1)[1].split()[1])
                if len(c) > 1 and c[1].endswith(script.encode()) and ppid == pid:
                    return int(p)
            except OSError:
                pass
    return None


triggers = {
    'checks': lambda: b'about to write' in buf,
    'load': lambda: seen('pg_restore') and time.time() - t_restore_seen[0] > 1.5 if t_restore_seen[0] else False,
    'swap': lambda: seen('RENAME TO'),
    'report': lambda: seen("FROM pg_database WHERE datname = 'poke_before_"),
}
t_restore_seen = [None]
asked = [False]
rpid = None
signalled = None
while time.time() - t0 < 300:
    if not pump():
        break
    if rpid is None:
        rpid = restore_pid()
    elif not os.path.exists(f'/proc/{rpid}') and not asked[0]:
        asked[0] = True
        time.sleep(0.3)
        pump()
        os.write(fd, b'echo "R""C=$?"\n')
    if t_restore_seen[0] is None and seen('pg_restore'):
        t_restore_seen[0] = time.time()
    if re.search(rb'\nRC=\d+', buf):
        break
    if phase != 'none' and signalled is None and triggers[phase]():
        signalled = time.time() - t0
        pgid = os.getpgid(rpid) if rpid else None
        if kind == 'HUP':
            os.close(fd)
            break
        first = kind.split('+')[0]
        if first == 'INT':
            os.write(fd, b'\x03')  # Ctrl-C: the terminal sends SIGINT to the foreground group
        else:
            os.killpg(pgid, signal.SIGTERM)
        if '+' in kind:
            time.sleep(0.3)
            second = kind.split('+')[1]
            if second == 'INT':
                os.write(fd, b'\x03')
            else:
                try:
                    os.killpg(pgid, signal.SIGTERM)
                except ProcessLookupError:
                    print('  (second signal: the script had already ended)')

rc = None
if kind == 'HUP' and signalled is not None:
    # the shell dies of the hang-up; reap everything, keep the script's own status
    deadline = time.time() + 120
    while time.time() < deadline:
        try:
            p, st = os.waitpid(-1, 0)
        except ChildProcessError:
            break
        if p == rpid:
            rc = os.waitstatus_to_exitcode(st)
else:
    m = re.search(rb'\nRC=(\d+)', buf)
    rc = int(m.group(1)) if m else None
    try:
        os.write(fd, b'exit\n')
    except OSError:
        pass
    while True:
        try:
            os.waitpid(-1, 0)
        except ChildProcessError:
            break

time.sleep(1)
after = state()
text = buf.decode(errors='replace').replace('\r', '')
lines = [l for l in text.split('\n') if l.startswith('restore:') or 'Terminated' in l or l.startswith('^C') or 'ERROR' in l or 'pg_restore' in l]
last = [l for l in text.split('\n') if l.strip() and not l.startswith('RC=') and not l.startswith('$ ') and l.strip() != '$']
print(f'{label}: phase={phase} kind={kind} signal_at={signalled and round(signalled, 1)}s exit={rc} load={os.getloadavg()[0]:.1f}')
print(f'  before: dbs=[{before[0]}] poke=[{before[1]}]')
print(f'  after:  dbs=[{after[0]}] poke=[{after[1]}]')
for l in lines[-5:]:
    print('  | ' + l.replace(S, '<S>').replace(DUMP, '<dump>')[:230])
print('  last line: ' + (last[-1].replace(S, '<S>')[:200] if last else '(none)'))
