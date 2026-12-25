import os, pty, select, time
pid, fd = pty.fork()
if pid == 0:
    os.chdir('<S>/clone'); os.execve('/bin/bash', ['bash', '--norc', '--noprofile', '-i'], {'PATH': os.environ['PATH'], 'TERM': 'dumb', 'PS1': '$ '})
buf = b''
def pump(t):
    global buf
    end = time.time() + t
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.05)
        if r:
            try: buf += os.read(fd, 65536)
            except OSError: return
time.sleep(0.5); pump(0.5)
os.write(fd, b'scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml ps --services; echo "RC=$?"\n')
pump(15)
print(repr(buf[-300:]))
os.write(fd, b'exit\n'); pump(0.5)
