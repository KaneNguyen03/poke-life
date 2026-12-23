#!/usr/bin/env python3
"""Apply one exact-string mutation, run a command, record the result, revert.

usage: mutate.py <id> <description> <file> <old> <new> <cwd-rel> <cmd...>
"""
import json, os, subprocess, sys, time

ROOT = '<scratch>/clone'
LOG = '<scratch>/logs/mutations.jsonl'
OUT = '<scratch>/logs/mutations'
NOAI = '<scratch>/bin/noai'

mid, desc, rel, old, new, cwd_rel = sys.argv[1:7]
cmd = sys.argv[7:]
old = old.encode().decode('unicode_escape') if '\\n' in old else old
new = new.encode().decode('unicode_escape') if '\\n' in new else new
path = os.path.join(ROOT, rel)
src = open(path, encoding='utf-8').read()
count = src.count(old)
if count != 1:
    print(f'{mid}: old string found {count} times in {rel}; not applied')
    sys.exit(2)


def load():
    return float(open('/proc/loadavg').read().split()[0])


start = time.time()
while load() > 6 and not (time.time() - start > 480 and load() < 8):
    time.sleep(15)
open(path, 'w', encoding='utf-8').write(src.replace(old, new, 1))
os.makedirs(OUT, exist_ok=True)
t0 = time.time()
try:
    p = subprocess.run([NOAI, *cmd], cwd=os.path.join(ROOT, cwd_rel), capture_output=True, text=True, timeout=900)
    rc, output = p.returncode, p.stdout + p.stderr
except subprocess.TimeoutExpired as e:
    rc, output = 124, f'timeout: {e}'
finally:
    open(path, 'w', encoding='utf-8').write(src)
diff = subprocess.run(['git', 'status', '--porcelain', '--', rel], cwd=ROOT, capture_output=True, text=True).stdout.strip()
open(os.path.join(OUT, f'{mid}.log'), 'w').write(f'$ {" ".join(cmd)} (in {cwd_rel})\n{output}\nexit {rc}\n')
lines = [l for l in output.splitlines() if any(k in l for k in ('FAIL', '×', 'AssertionError', 'Expected', 'expected', 'Tests ', 'error', 'Error'))]
rec = {
    'id': mid,
    'change': desc,
    'file': rel,
    'command': ' '.join(cmd),
    'exit': rc,
    'result': 'killed' if rc != 0 else 'survived',
    'evidence': lines[:4],
    'seconds': round(time.time() - t0),
    'load_at_start': load(),
    'reverted_clean': diff == '',
}
open(LOG, 'a').write(json.dumps(rec) + '\n')
print(f"{mid} {rec['result']} exit={rc} {rec['seconds']}s reverted_clean={rec['reverted_clean']} | {' / '.join(l.strip()[:110] for l in lines[:2])}")
