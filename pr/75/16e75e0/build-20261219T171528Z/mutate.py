import json, subprocess, sys, re

repo, spec, log = sys.argv[1], sys.argv[2], sys.argv[3]
mutations = json.load(open(spec, encoding='utf8'))
out = open(log, 'a', encoding='utf8')
for m in mutations:
    path = f"{repo}/{m['file']}"
    original = open(path, encoding='utf8').read()
    if original.count(m['old']) != 1:
        out.write(f"{m['id']}\tSKIP old text found {original.count(m['old'])} times\n"); out.flush(); continue
    open(path, 'w', encoding='utf8').write(original.replace(m['old'], m['new']))
    try:
        r = subprocess.run(m['cmd'], shell=True, cwd=f"{repo}/{m['cwd']}", capture_output=True, text=True, timeout=900)
        text = re.sub(r'\x1b\[[0-9;]*m', '', r.stdout + r.stderr)
        failed = sorted(set(re.findall(r'(?:×|FAIL)\s+(.*?)(?:\s+\d+ms)?$', text, re.M)))
        out.write(f"{m['id']}\t{m['why']}\texit={r.returncode}\t" + ' | '.join(failed)[:900] + "\n"); out.flush()
    finally:
        open(path, 'w', encoding='utf8').write(original)
    dirty = subprocess.run(['git', 'status', '--porcelain'], cwd=repo, capture_output=True, text=True).stdout.strip()
    if dirty:
        out.write(f"STOP tree dirty after {m['id']}: {dirty}\n"); break
out.close()
