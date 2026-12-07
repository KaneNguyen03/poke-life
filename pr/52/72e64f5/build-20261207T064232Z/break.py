import subprocess, sys, re, json, os
clone = '/tmp/tmp.iRqDwyoENi/clone'
name, path, old, new, cwd, cmd = sys.argv[1:7]
p = os.path.join(clone, path)
s = open(p).read()
if old not in s:
    print(f'{name}: MUTATION DID NOT APPLY'); sys.exit(3)
open(p, 'w').write(s.replace(old, new, 1))
diff = subprocess.run(['git', 'diff', '--', path], cwd=clone, capture_output=True, text=True).stdout
r = subprocess.run(cmd, shell=True, cwd=os.path.join(clone, cwd), capture_output=True, text=True)
subprocess.run(['git', 'checkout', '--', path], cwd=clone)
out = re.sub(r'\x1b\[[0-9;]*m', '', r.stdout + r.stderr)
log = f'/tmp/tmp.63kIW1TJYg/break-{name}.log'
open(log, 'w').write(f'$ cd {cwd} && {cmd}\n# mutation\n{diff}\n# output\n{out}\n# exit {r.returncode}\n')
fails = [l.strip() for l in out.splitlines() if re.search(r'(×|✘|FAIL |AssertionError|Error:|expected .* to|Tests .*failed|failed$)', l)]
print(f'{name}: exit={r.returncode}')
for l in fails[:6]: print('   ', l[:220])
