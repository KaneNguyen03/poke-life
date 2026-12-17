import os, signal, socket, subprocess, sys, time
from lib import *

root = PROBE / 'http'
(root / 'cgi-bin').mkdir(parents=True)
(root / 'repos').mkdir()
bare = root / 'repos' / 'remote.git'
subprocess.run(['git', 'init', '-q', '--bare', str(bare)], check=True)
subprocess.run(['git', '--git-dir', str(bare), 'config', 'http.receivepack', 'true'], check=True)
backend = subprocess.run(['git', '--exec-path'], stdout=subprocess.PIPE).stdout.decode().strip() + '/git-http-backend'
wrapper = root / 'cgi-bin' / 'git'
wrapper.write_text(f'#!/bin/sh\nGIT_PROJECT_ROOT="{root / "repos"}" GIT_HTTP_EXPORT_ALL=1 exec "{backend}"\n')
wrapper.chmod(0o755)
s = socket.socket()
s.bind(('127.0.0.1', 0))
port = s.getsockname()[1]
s.close()
server = subprocess.Popen([sys.executable, '-I', '-c', f'''
import http.server, os, warnings
warnings.simplefilter("ignore")
os.chdir({str(root)!r})
h = http.server.CGIHTTPRequestHandler
h.cgi_directories = ["/cgi-bin"]
h.log_message = lambda *a: None
http.server.ThreadingHTTPServer(("127.0.0.1", {port}), h).serve_forever()
'''], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)
url = f'http://127.0.0.1:{port}/cgi-bin/git/remote.git'
lines = []
try:
    for label, extra in [('plain', {}), ('under a global config file that sets core.autocrlf, a global ignore rule and a hooks path', None)]:
        d = PROBE / ('http-src-' + str(len(lines)))
        d.mkdir()
        (d / 'out.txt').write_text('a clean log over http\r\nsecond line\r\n')
        (d / 'run.log').write_text('an honest .log file\n')
        env = base_env(QA_LOGS_REMOTE=url)
        if extra is None:
            hooks = PROBE / 'http-global-hooks'
            hooks.mkdir()
            (hooks / 'pre-push').write_text('#!/bin/sh\necho "a global pre-push hook ran" >&2\nexit 1\n')
            (hooks / 'pre-push').chmod(0o755)
            ign = PROBE / 'http-ignore'
            ign.write_text('*.log\n')
            gc = PROBE / 'http-gitconfig'
            gc.write_text(f'[core]\n\tautocrlf = true\n\texcludesFile = {ign}\n\thooksPath = {hooks}\n')
            env['GIT_CONFIG_GLOBAL'] = str(gc)
        p = subprocess.run(['bash', str(QA['head'] / 'save-log.sh'), str(d), next_dest()], cwd=str(CLONE), env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300)
        out = p.stdout.decode(errors='replace').replace(str(port), '<port>')
        tip = subprocess.run(['git', '--git-dir', str(bare), 'rev-parse', '-q', '--verify', 'qa-logs'], stdout=subprocess.PIPE).stdout.decode().strip()
        same = []
        if p.returncode == 0:
            dest = [l for l in out.splitlines() if l.startswith('saved: ')][0][7:]
            for n in ('out.txt', 'run.log'):
                blob = subprocess.run(['git', '--git-dir', str(bare), 'cat-file', '-p', f'qa-logs:{dest}/{n}'], stdout=subprocess.PIPE).stdout
                same.append(f'{n} byte for byte: {blob == (d / n).read_bytes()}')
        lines.append(f'== save over smart HTTP ({label}): exit {p.returncode}; {"; ".join(same)}')
        lines += ['    | ' + l for l in mask(out).splitlines()]
finally:
    server.send_signal(signal.SIGTERM)
    server.wait(timeout=10)
    lines.append(f'server stopped (its own pid, {server.pid}): exit {server.returncode}')
(S / 'logs/http-save.txt').write_text('\n'.join(lines) + '\n')
print('\n'.join(lines))
