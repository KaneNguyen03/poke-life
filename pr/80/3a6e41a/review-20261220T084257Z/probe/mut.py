import subprocess, sys, os
clone, tmp = sys.argv[1], sys.argv[2]
f = 'evals/planted/add-case.mjs'
M = [('M21 escaped not stored in source', "? { pr: Number(flag('pr')), escaped: flag('escaped') }", "? { pr: Number(flag('pr')) }"),
     ('M22 --escaped still requires --review/--finding', "...(escaped ? ['escaped'] : ['review', 'finding']),", "...(escaped ? ['escaped', 'review', 'finding'] : ['review', 'finding']),")]
for name, old, new in M:
    p = f'{clone}/{f}'; t = open(p).read(); assert t.count(old) == 1, name
    open(p, 'w').write(t.replace(old, new))
    try:
        r = subprocess.run(['node', 'evals/planted/run.test.mjs'], cwd=clone, capture_output=True, text=True, env={**os.environ, 'TMPDIR': tmp}, timeout=900)
        lines = r.stdout.splitlines()
        fails = [l for l in lines if l.startswith('FAIL')]
        detail = [l.strip() for l in lines if 'AssertionError' in l or 'missing:' in l or 'pr: 2' in l][:2]
        print(f"{name} | exit {r.returncode} | {'killed' if r.returncode else 'SURVIVED'} | {lines[-1] if lines else ''} | {' / '.join(fails)} | {' / '.join(detail)[:300]}", flush=True)
    finally:
        subprocess.run(['git', 'checkout', '--', f], cwd=clone, check=True)
print('clean:', subprocess.run(['git', 'status', '--porcelain'], cwd=clone, capture_output=True, text=True).stdout.strip() == '', '| left in TMPDIR:', len(os.listdir(tmp)))
