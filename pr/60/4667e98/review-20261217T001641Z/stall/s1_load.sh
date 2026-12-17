#!/usr/bin/env bash
set -u
here="$(cd "$(dirname "$0")" && pwd)"
clone="${1:?clone}"
work="$(mktemp -d -p "$here")"
awk '/^fx\(\) \{/{p=1} p{print} p && /^\}$/{exit}' "$clone/scripts/qa/qa.test.sh" > "$work/fx-new.sh"
echo "== the head's search loop alone, 100,000 builds (same expression as qa.test.sh's nul_free_deflate)"
python3 -I - <<'EOF'
import os, time, zlib, collections
prefix = b"authorization: token "
t0 = time.monotonic(); worst = 0; hist = collections.Counter(); over = 0
for _ in range(100000):
    for i in range(1, 1001):
        blob = zlib.compress(prefix + b"ghp_" + os.urandom(18).hex().encode() + b" " + os.urandom(8).hex().encode())
        if b"\0" not in blob:
            break
    else:
        over += 1
    worst = max(worst, i); hist[i] += 1
total = sum(k * v for k, v in hist.items())
print(f"builds 100000, reached the 1000-try bound {over}, most tries {worst}, mean tries {total / 100000:.2f}, success per try {100000 / total:.3f}, {time.monotonic() - t0:.1f} s")
EOF
echo "== the head's fx zlibtail itself, 2,000 runs"
python3 -I - "$work/fx-new.sh" "$work" <<'EOF'
import subprocess, sys, time, statistics
fx, work = sys.argv[1], sys.argv[2]
times = []; fails = 0
for i in range(2000):
    t = time.monotonic()
    p = subprocess.run(['bash', '-c', 'fail=0; . "$1"; fx "$2" zlibtail unused-argument; echo "$fail"', '_', fx, f'{work}/z.bin'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    times.append(time.monotonic() - t)
    if p.returncode != 0 or p.stdout.decode().strip().splitlines()[-1] != '0':
        fails += 1
times.sort()
print(f"runs 2000, failed {fails}, median {statistics.median(times)*1000:.0f} ms, 99th {times[1979]*1000:.0f} ms, longest {times[-1]*1000:.0f} ms")
EOF
echo "== forcing the 1,000-try bound: every compress of the zlibtail prefix returns a blob holding a NUL"
mkdir -p "$work/force-bound"
printf 'import zlib\n_c = zlib.compress\ndef compress(d, *a, **k):\n    return b"\\0" if d.startswith(b"authorization: token ") else _c(d, *a, **k)\nzlib.compress = compress\n' > "$work/force-bound/sitecustomize.py"
s=$(date +%s.%N)
PYTHONPATH="$work/force-bound" bash -c 'fail=0; . "$1"; fx "$2" zlibtail unused-argument; echo "fail=$fail"' _ "$work/fx-new.sh" "$work/forced.bin" 2>&1 | sed 's/^/    | /'
echo "    ended after $(echo "$(date +%s.%N) - $s" | bc | cut -c1-5) s"
echo "== forcing the time limit: the zlibtail compress sleeps 600 s"
mkdir -p "$work/force-time"
printf 'import time, zlib\n_c = zlib.compress\ndef compress(d, *a, **k):\n    if d.startswith(b"authorization: token "):\n        time.sleep(600)\n    return _c(d, *a, **k)\nzlib.compress = compress\n' > "$work/force-time/sitecustomize.py"
s=$(date +%s.%N)
PYTHONPATH="$work/force-time" bash -c 'fail=0; . "$1"; fx "$2" zlibtail unused-argument; echo "fail=$fail"' _ "$work/fx-new.sh" "$work/forced2.bin" 2>&1 | sed 's/^/    | /'
echo "    ended after $(echo "$(date +%s.%N) - $s" | bc | cut -c1-5) s"
rm -rf -- "$work"
