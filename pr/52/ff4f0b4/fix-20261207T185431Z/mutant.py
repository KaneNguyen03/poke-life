import os, re, subprocess, sys, time
clone, name, path, old, new, cwd, cmd = sys.argv[1:8]
notes = '/tmp/tmp.JpQ9jLsGO9'
def load():
    return float(open('/proc/loadavg').read().split()[0])
for _ in range(45):
    if load() <= 4: break
    time.sleep(20)
start_load = load()
p = os.path.join(clone, path)
s = open(p).read()
if old not in s:
    print(f'{name}: MUTATION DID NOT APPLY'); sys.exit(3)
open(p, 'w').write(s.replace(old, new, 1))
diff = subprocess.run(['git', 'diff', '--', path], cwd=clone, capture_output=True, text=True).stdout
r = subprocess.run(cmd, shell=True, cwd=os.path.join(clone, cwd), capture_output=True, text=True)
subprocess.run(['git', 'checkout', '--', path], cwd=clone)
out = re.sub(r'\x1b\[[0-9;]*m', '', r.stdout + r.stderr)
head = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=clone, capture_output=True, text=True).stdout.strip()
open(f'{notes}/{name}.log', 'w').write(f'head {head}, load at start {start_load}\n$ cd {cwd} && {cmd}\n# mutation\n{diff}\n# output\n{out}\n# exit {r.returncode}\n')
tests = [l.strip() for l in out.splitlines() if re.search(r'Tests .*(passed|failed)|\d+ (passed|failed)', l)]
fails = [l.strip() for l in out.splitlines() if re.search(r'(×|✘|AssertionError|Error:)', l)]
print(f'{name} @ {head}: exit={r.returncode} {tests[-1] if tests else ""}')
for l in fails[:4]: print('   ', l[:200])
