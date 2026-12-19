import json
import subprocess
import sys
import time

ROOT = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:] if len(sys.argv) > 3 else None
import importlib.util
_spec = importlib.util.spec_from_file_location('ml', '<home>/qa/pr68-r2/notes/mutants_list.py')
_ml = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ml)
MUTANTS = _ml.MUTANTS


def run(cmd, cwd):
    started = time.time()
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr, round(time.time() - started, 1)


results = []
for mid, name, path, old, new, tests in MUTANTS:
    if ONLY and mid not in ONLY:
        continue
    full = f'{ROOT}/{path}'
    src = open(full, encoding='utf8').read()
    count = src.count(old)
    if count != 1:
        results.append({'id': mid, 'name': name, 'file': path, 'error': f'pattern found {count} times'})
        print(mid, 'PATTERN', count, flush=True)
        continue
    open(full, 'w', encoding='utf8').write(src.replace(old, new))
    try:
        code, out, secs = run(['../../node_modules/.bin/vitest', 'run', *tests], f'{ROOT}/apps/web')
    finally:
        subprocess.run(['git', 'checkout', '--', path], cwd=ROOT, check=True)
    failed = [l.strip() for l in out.splitlines() if l.strip().startswith(('×', 'FAIL', '✗'))][:4]
    summary = [l.strip() for l in out.splitlines() if 'Tests ' in l][-1:]
    verdict = 'killed' if code != 0 else 'survived'
    results.append({'id': mid, 'name': name, 'file': path, 'tests': tests, 'exit': code,
                    'verdict': verdict, 'first_red': failed, 'summary': summary, 'seconds': secs})
    print(mid, verdict, code, summary, failed[:2], flush=True)
    with open(f'{OUT}/mutant-{mid}.txt', 'w', encoding='utf8') as f:
        f.write(f'{mid} {name}\nfile {path}\n--- old\n{old}\n--- new\n{new}\ncommand: vitest run {" ".join(tests)} (in apps/web)\nexit {code}\n\n{out}')

json.dump(results, open(f'{OUT}/mutants{"-" + "-".join(ONLY) if ONLY else ""}.json', 'w'), indent=1, ensure_ascii=False)
dirty = subprocess.run(['git', 'status', '--short'], cwd=ROOT, capture_output=True, text=True).stdout
print('clean tree after mutants:', dirty == '', flush=True)
