import os
import re
import subprocess

O = "<scratch>/out/hb"
src = subprocess.run(
    ["git", "-C", "<scratch>/clone", "show", "HEAD:packages/domain/src/repair.test.ts"],
    check=True, capture_output=True, text=True,
).stdout.splitlines()
tests = {}
for n, line in enumerate(src, 1):
    m = re.match(r"\s*it\('([^']+)'", line)
    if m:
        tests[m.group(1)] = n
ansi = re.compile(r"\x1b\[[0-9;]*m")
names = ["none-before"] + subprocess.run(
    ["python3", "<scratch>/out/breaks.py", "--list"], capture_output=True, text=True
).stdout.split() + ["none-after"]
for b in names:
    log = ansi.sub("", open(f"{O}/{b}.log").read())
    ex = open(f"{O}/{b}.exit").read().strip()
    failed = [f":{ln} {t[:40]}" for t, ln in tests.items() if re.search(r"(FAIL|×) .*> " + re.escape(t), log)]
    locs = sorted(set(re.findall(r"src/repair\.test\.ts:(\d+:\d+)", log)))
    summary = next((l.strip() for l in log.splitlines() if re.match(r"\s*Tests\s", l)), "")
    print(f"{b}: exit {ex}; {summary}; failing: {failed}; at {locs}")
