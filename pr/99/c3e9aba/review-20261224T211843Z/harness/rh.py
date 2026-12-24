#!/usr/bin/env python3
# Rehearsal driver for the PR 99 review: runs infra/deploy.sh <local tag> of the scratch clone
# from a real pseudo-terminal (interactive bash, job control) or as a background job of a script,
# sends signals at named moments, and records the last line, the exit status and the state after.
import ctypes, os, pty, re, select, signal, subprocess, sys, threading, time

CLONE = '<scratch>/clone'
D = [CLONE + '/scripts/docker.sh']
P = 'poke-life-rehearsal'
IMG = 'ghcr.io/kanenguyen03/poke-life-api:'
SECRET_NAMES = {'JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY'}
ENV = {k: v for k, v in os.environ.items() if k not in SECRET_NAMES and not k.startswith('ANTHROPIC')}
ENV['TERM'] = 'xterm'
ctypes.CDLL(None).prctl(36, 1, 0, 0, 0)  # PR_SET_CHILD_SUBREAPER: orphans come back to us
T0 = time.time()
reaped = {}
names = {}


def t():
    return f'{time.time() - T0:6.1f}s'


def log(*a):
    print(t(), *a, flush=True)


def sh(args, timeout=30):
    r = subprocess.run(args, capture_output=True, text=True, timeout=timeout, env=ENV)
    return (r.stdout + r.stderr).strip()


def api():
    out = sh(D + ['inspect', '-f', '{{.Config.Image}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}', P + '-api-1'])
    return out.replace(IMG, '')


def readyz():
    return sh(['curl', '-s', '-o', '/dev/null', '-m', '5', '-w', '%{http_code}', '127.0.0.1:3000/api/v1/readyz'])


def current():
    f = CLONE + '/infra/.current'
    return open(f).read().strip() if os.path.exists(f) else '(no file)'


def containers():
    out = sh(D + ['ps', '-a', '--filter', 'label=com.docker.compose.project=' + P, '--format', '{{.Names}} {{.Image}} {{.Status}}'])
    return out.replace(IMG, '').replace('\n', '; ')


def lock_free():
    return subprocess.run(['flock', '-n', CLONE + '/infra', 'true']).returncode == 0


def cmdline(pid):
    try:
        return open(f'/proc/{pid}/cmdline', 'rb').read().replace(b'\0', b' ').decode(errors='replace').strip()
    except OSError:
        return None


def ppid_of(pid):
    try:
        return int(open(f'/proc/{pid}/stat').read().rsplit(')', 1)[1].split()[1])
    except OSError:
        return None


def ids(pid):
    try:
        f = open(f'/proc/{pid}/stat').read().rsplit(')', 1)[1].split()
        return f'ppid={f[1]} pgid={f[2]} sid={f[3]} tty_nr={f[4]}'
    except OSError:
        return 'gone'


def pids():
    return [int(p) for p in os.listdir('/proc') if p.isdigit()]


def fd9_holders():
    out = []
    for p in pids():
        try:
            if os.readlink(f'/proc/{p}/fd/9') == CLONE + '/infra':
                out.append(f'{p} [{ids(p)}] {(cmdline(p) or "")[:110]}')
        except OSError:
            pass
    return out


def fd_targets(pid):
    r = {}
    for n in (0, 1, 2):
        try:
            r[n] = os.readlink(f'/proc/{pid}/fd/{n}')
        except OSError:
            r[n] = '?'
    return r


def detached_composes():
    out = []
    for p in pids():
        c = cmdline(p) or ''
        if 'compose' in c and CLONE + '/infra/compose.prod.yml' in c and P in c:
            out.append(p)
    return out


def reap():
    while True:
        try:
            pid, st = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            return
        if pid == 0:
            return
        reaped[pid] = os.waitstatus_to_exitcode(st)


def child_deploy(parent):
    for p in pids():
        if ppid_of(p) == parent and 'infra/deploy.sh' in (cmdline(p) or ''):
            return p
    return None


def state(label):
    log(f'STATE {label}: api=[{api()}] readyz={readyz()} .current={current()} lock_free={lock_free()}')
    log(f'  containers: {containers()}')


ANSI = re.compile(rb'\x1b\[[0-9;?]*[A-Za-z]|\x1b[()][A-Z0-9]|\r')


def clean(b):
    return ANSI.sub(b'', b).decode(errors='replace')


class Run:
    def __init__(self, mode, tag):
        self.mode, self.tag, self.buf, self.fd, self.deploy, self.lead = mode, tag, b'', None, None, None
        if mode == 'term':
            pid, fd = pty.fork()
            if pid == 0:
                os.chdir(CLONE)
                os.execvpe('bash', ['bash', '--norc', '--noprofile', '-i'], ENV)
            self.lead, self.fd = pid, fd
            threading.Thread(target=self.pump, daemon=True).start()
            time.sleep(0.5)
            os.write(fd, f"PS1='qa99$ '; infra/deploy.sh {tag}; echo QA99_EXIT=$?\n".encode())
        else:
            self.out = open(f'<scratch>/harness/bg-{os.getpid()}.out', 'wb+')
            p = subprocess.Popen(['bash', '-c', f'infra/deploy.sh {tag} & trap "" INT TERM HUP; wait $!; echo QA99_EXIT=$?'],
                                 cwd=CLONE, stdin=subprocess.DEVNULL, stdout=self.out, stderr=subprocess.STDOUT,
                                 start_new_session=True, env=ENV)
            self.lead = p.pid
            self.popen = p
        for _ in range(100):
            self.deploy = child_deploy(self.lead)
            if self.deploy:
                break
            time.sleep(0.05)
        names[self.deploy] = 'deploy.sh'
        log(f'started {mode} {tag}: lead={self.lead} deploy.sh={self.deploy} [{ids(self.deploy)}]')

    def pump(self):
        while self.fd is not None:
            try:
                r, _, _ = select.select([self.fd], [], [], 0.2)
                if r:
                    d = os.read(self.fd, 65536)
                    if not d:
                        return
                    self.buf += d
            except (OSError, TypeError, ValueError):
                return

    def text(self):
        if self.mode == 'term':
            return clean(self.buf)
        self.out.flush()
        return clean(open(self.out.name, 'rb').read())

    def deploy_alive(self):
        reap()
        return self.deploy not in reaped and os.path.exists(f'/proc/{self.deploy}') and \
            not open(f'/proc/{self.deploy}/stat').read().rsplit(')', 1)[1].split()[0] == 'Z'

    def act(self, a):
        k, _, v = a.partition(':')
        if k == 'sleep':
            time.sleep(float(v))
        elif k == 'wait_api':
            end = time.time() + 180
            while time.time() < end and not api().startswith(v + ' running'):
                time.sleep(0.3)
            log(f'api now [{api()}]')
        elif k == 'wait_text':
            end = time.time() + 240
            while time.time() < end and v not in self.text():
                time.sleep(0.1)
            log(f'saw {v!r}: {v in self.text()}')
        elif k == 'ctrl_c':
            os.write(self.fd, b'\x03')
            log('Ctrl-C typed on the terminal')
        elif k in ('int', 'term', 'hup'):
            sig = {'int': signal.SIGINT, 'term': signal.SIGTERM, 'hup': signal.SIGHUP}[k]
            pg = os.getpgid(self.deploy)
            os.killpg(pg, sig)
            log(f'{sig.name} to process group {pg}')
        elif k == 'hangup':
            fd, self.fd = self.fd, None
            os.close(fd)
            log('terminal closed (pty master closed)')
        elif k == 'kill9':
            os.kill(self.deploy, signal.SIGKILL)
            log(f'SIGKILL to deploy.sh {self.deploy}')
        elif k == 'fd9':
            for h in fd9_holders():
                log(f'  fd9 -> infra (own gid): {h}')
            log('fd scan (as group docker):')
            print(sh(['sg', 'docker', '-c', 'python3 -I <scratch>/harness/fdscan.py <scratch>/clone/infra']) or '  none', flush=True)
        elif k == 'composes':
            for p in detached_composes():
                names[p] = 'compose'
                log(f'  compose {p} [{ids(p)}] fds={fd_targets(p)} {(cmdline(p) or "")[:90]}')
        elif k == 'lock':
            log(f'lock free: {lock_free()}')
        elif k == 'deploy2':
            r = subprocess.run(['infra/deploy.sh', v], cwd=CLONE, capture_output=True, text=True, env=ENV, timeout=400)
            last = (r.stdout + r.stderr).strip().splitlines()[-1:] or ['']
            log(f'second deploy {v}: exit={r.returncode} last={last[0]!r}')
        elif k == 'state':
            state(v or 'now')
        else:
            raise SystemExit(f'unknown action {a}')

    def finish(self, timeout=400):
        end = time.time() + timeout
        status = None
        while time.time() < end:
            reap()
            if self.deploy in reaped:
                status = reaped[self.deploy]
                break
            m = re.search(r'QA99_EXIT=(\d+)', self.text())
            if m:
                status = int(m.group(1))
                break
            time.sleep(0.2)
        time.sleep(0.5)
        reap()
        txt = self.text()
        lines = [l for l in txt.splitlines() if l.strip() and 'QA99_EXIT' not in l and not l.startswith('qa99$')]
        deploy_lines = [l.strip() for l in lines if 'deploy:' in l]
        log(f'ENDED exit={status} (deploy.sh pid {self.deploy}: {"reaped by us " + str(reaped.get(self.deploy)) if self.deploy in reaped else "reaped by its shell"})')
        log(f'  last line printed: {lines[-1].strip() if lines else "(none)"!r}')
        log(f'  deploy: lines: {deploy_lines}')
        if self.mode != 'term':
            self.popen.wait(timeout=30)
        return txt


def main():
    mode, tag, *acts = sys.argv[1:]
    state('before')
    r = Run(mode, tag)
    for a in acts:
        if a == 'END':
            break
        r.act(a)
    txt = r.finish()
    for p in list(names):
        if p and p != r.deploy and p in reaped:
            log(f'  reaped orphan {names[p]} {p}: exit {reaped[p]}')
    rest = acts[acts.index('END') + 1:] if 'END' in acts else []
    for a in rest:
        r.act(a)
    state('after')
    left = [f'{p} {(cmdline(p) or "")[:100]}' for p in detached_composes()]
    log(f'  compose processes left: {left or "none"}')
    log('  fd holders of infra left (as group docker): ' + (sh(['sg', 'docker', '-c', 'python3 -I <scratch>/harness/fdscan.py <scratch>/clone/infra']) or 'none'))
    with open(sys.argv[0] + '.transcript', 'a') as f:
        f.write(f'\n===== {mode} {tag} {" ".join(acts)}\n{txt}\n')


if __name__ == '__main__':
    main()
