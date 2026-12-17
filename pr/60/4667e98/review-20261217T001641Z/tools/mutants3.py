import json, os, re, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from lib import mask

S = Path('<scratch>')
M = S / 'mutclone'
OUT = S / 'logs/mutants'
OUT.mkdir(parents=True, exist_ok=True)
SL, SC, TOML, QT = 'scripts/qa/save-log.sh', 'scripts/qa/scan-check.mjs', 'scripts/qa/gitleaks-logs.toml', 'scripts/qa/qa.test.sh'
V6 = "regex = '''(?i)(?:^|[^0-9a-f:])(fd7a:115c:a1e0(?::[0-9a-f:]*))'''"
MASK = '["tailnet address", /(?<![0-9a-f:])fd7a:115c:a1e0(?::[0-9a-f:]*)/gi, ""],'
from mutants3_list import MUTANTS
only = sys.argv[1:]
summary_path = OUT / 'summary3.json'
summary = json.loads(summary_path.read_text()) if summary_path.exists() else {}
env = os.environ.copy()
for k in ['GH_TOKEN', 'GITHUB_TOKEN', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_API_KEY']:
    env.pop(k, None)
env.update(GIT_COMMITTER_NAME='qa', GIT_COMMITTER_EMAIL='qa@invalid')
for mid, what, path, old, new in MUTANTS:
    if only and mid not in only:
        continue
    if mid in summary and not only:
        continue
    f = M / path
    text = f.read_text()
    if text.count(old) != 1:
        summary[mid] = {'what': what, 'error': f'anchor found {text.count(old)} times'}
        summary_path.write_text(json.dumps(summary, indent=1) + '\n')
        print(mid, 'ANCHOR', text.count(old), flush=True)
        continue
    f.write_text(text.replace(old, new))
    diff = subprocess.run(['git', '-C', str(M), 'diff', '--no-color'], stdout=subprocess.PIPE).stdout.decode()
    while os.getloadavg()[0] > 6:
        time.sleep(30)
    load = os.getloadavg()[0]
    t0 = time.monotonic()
    p = subprocess.run(['bash', QT], cwd=str(M), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    secs = round(time.monotonic() - t0, 1)
    out = mask(p.stdout.decode(errors='replace'))
    subprocess.run(['git', '-C', str(M), 'checkout', '--', path])
    fails = [l for l in out.split('\n') if l.startswith('FAIL')]
    total = re.findall(r'self-test: (\d+)/(\d+) passed', out)
    (OUT / f'{mid}-4667e98.txt').write_text(f'mutant {mid}: {what}\nstart-load {load} seconds {secs} exit {p.returncode}\n--- diff\n{mask(diff)}\n--- output\n{out}')
    summary[mid] = {'what': what, 'exit': p.returncode, 'total': total[-1] if total else None, 'fails': [x[:200] for x in fails], 'seconds': secs, 'load': load}
    summary_path.write_text(json.dumps(summary, indent=1) + '\n')
    print(mid, p.returncode, total[-1] if total else None, len(fails), flush=True)
clean = subprocess.run(['git', '-C', str(M), 'status', '--porcelain'], stdout=subprocess.PIPE).stdout.decode()
print('mutclone clean:', not clean.strip())
