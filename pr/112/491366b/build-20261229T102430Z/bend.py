import sys
root,name=sys.argv[1:]
rp=f'{root}/{name}/evals/review/run-case.sh'; tp=f'{root}/{name}/evals/review/run-case.test.mjs'
s=open(rp).read(); t=open(tp).read()
def r(a,b):
    global s
    assert s.count(a)==1,(name,a); s=s.replace(a,b)
EXIT='''trap 'rm -rf "$base" "$stage" ${part:+"$part"}' EXIT'''
MK='base="$(mktemp -d)"; stage="$(mktemp -d)"; part=""'
TERM="trap 'exit 143' TERM"
TOP='set -euo pipefail\nid='
if name in('B1-no-cleanup','B1-main-test'): r(EXIT,"trap ':' EXIT")
elif name=='B2-only-base': r(EXIT,EXIT.replace(' "$stage"',''))
elif name=='B3-only-stage': r(EXIT,EXIT.replace('"$base" ',''))
elif name=='B4-cleanup-at-end': r(EXIT+'\n',''); s=s.rstrip('\n')+'\nrm -rf "$base" "$stage"\n'
elif name=='B5-both-outside': r(MK,MK.replace('mktemp -d','mktemp -d -p "$PROBE_ELSE"'))
elif name=='B6-one-outside': r(MK,MK.replace('stage="$(mktemp -d)"','stage="$(mktemp -d -p "$PROBE_ELSE")"'))
elif name=='B7-early-signal': r(MK,TERM+'; kill -TERM $$\n'+MK)
elif name=='B8-cleanup-late-detached': r(EXIT,'''trap '(sleep 3; rm -rf "$base" "$stage") >/dev/null 2>&1 &' EXIT''')
elif name=='B9-cleanup-late-pipes-held': r(EXIT,'''trap '(sleep 3; rm -rf "$base" "$stage") &' EXIT''')
elif name=='B10-term-drops-exit-trap': r(TERM,"trap 'trap - EXIT; exit 143' TERM")
elif name=='M1-exit2-at-once': r(TOP,'set -euo pipefail\nexit 2\nid=')
elif name=='M2-limit': r(TOP,'set -euo pipefail\nsleep 12\nid='); assert t.count('limit = 120')==1; t=t.replace('limit = 120','limit = 5')
elif name=='M3-killed': r(TOP,'set -euo pipefail\nkill -KILL $$\nid=')
elif name=='M4-session-without-mark': r(TOP,'set -euo pipefail\nunset STUB_MODE\nid=')
elif name!='T-true': raise SystemExit(name)
open(rp,'w').write(s); open(tp,'w').write(t)
