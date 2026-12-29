import ctypes, os, sys, time, struct, subprocess, threading, signal
# probe.py <kept scratch> <n> <direct|sg> [status-mode]
scratch, n, route, mode = sys.argv[1:5]
libc = ctypes.CDLL(None, use_errno=True)
assert libc.prctl(36, 1, 0, 0, 0) == 0
tmp = f"{scratch}/probe-tmp-{n}"; os.mkdir(tmp)
mark = f"{scratch}/probe-mark-{n}"; store = f"{scratch}/probe-store-{n}"
fd = libc.inotify_init1(os.O_NONBLOCK)
assert libc.inotify_add_watch(fd, tmp.encode(), 0x100|0x200|0x40|0x80) >= 0
ev=[]; t0=time.time(); stop=False
def drain():
    try: b=os.read(fd,65536)
    except BlockingIOError: return
    while b:
        _,m,_,l=struct.unpack("iIII",b[:16]); name=b[16:16+l].rstrip(b"\0").decode(); b=b[16+l:]
        ev.append((round(time.time()-t0,2),"create" if m&0x100 else "delete" if m&0x200 else "move",name))
def loop():
    while not stop: drain(); time.sleep(0.02)
th=threading.Thread(target=loop); th.start()
bind=f"{scratch}/bin"
if route=="direct":
    d=f"{scratch}/idbin"; os.makedirs(d,exist_ok=True)
    open(d+"/id","w").write('#!/bin/sh\n[ "$1" = -nG ] && { echo docker; exit; }\nexec /usr/bin/id "$@"\n'); os.chmod(d+"/id",0o755); bind=d+":"+bind
e=dict(os.environ); e.update(PATH=bind+":"+e["PATH"],ANTHROPIC_BASE_URL="https://made-up-endpoint.invalid:8443/v1",ANTHROPIC_AUTH_TOKEN="made-up-token-0123456789abcdef",ANTHROPIC_API_KEY="",GH_TOKEN="",GITHUB_TOKEN="",STUB_MARK=mark,STUB_TMP=tmp,TMPDIR=tmp)
if mode=="signal": e["STUB_MODE"]="signal"
p=subprocess.Popen(["sh","-c",'STUB_RUNNER=$$; export STUB_RUNNER; exec "$0" "$@"',f"{scratch}/tree/evals/review/run-case.sh","rv-fixture",store],env=e,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
rc=p.wait()
left=os.listdir(tmp)
alive=[]
for pid in filter(str.isdigit,os.listdir("/proc")):
    try: s=open(f"/proc/{pid}/stat").read()
    except OSError: continue
    r=s.rsplit(")",1)[1].split()
    if int(r[1])==os.getpid(): alive.append((pid,s.split("(")[1].split(")")[0],r[0]))
stop=True; th.join(); drain()
print(f"route={route} mode={mode} rc={rc} secs={time.time()-t0:.1f} left={left} alive={alive}")
if mode=="signal": print("  start mark:",open(mark+".started").read().split())
print("  top-level events:",ev)
