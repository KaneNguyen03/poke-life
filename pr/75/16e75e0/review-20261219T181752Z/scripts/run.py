import json, os, subprocess, sys, time

CLONE = '<scratch>/clone'
OUT = '<scratch>/logs/mutations'
os.makedirs(OUT, exist_ok=True)
muts = json.load(open(os.environ.get('MUTS', '<scratch>/mut/mutations.json')))
only = set(sys.argv[1:])


def gate():
    start = time.time()
    while True:
        load = float(open('/proc/loadavg').read().split()[0])
        waited = time.time() - start
        if load <= 6 or (waited >= 480 and load < 8):
            return load, int(waited)
        time.sleep(10)


def command(test):
    kind, _, arg = test.partition(':')
    if kind == 'int':
        return ['npm', 'run', 'test:int', '-w', '@poke-life/api', '--', arg]
    if kind == 'web':
        return ['npm', 'test', '-w', '@poke-life/web', '--', arg]
    if kind == 'planted-selftest':
        return ['node', 'evals/planted/run.test.mjs']
    if kind == 'cmd':
        return ['bash', '-c', arg]
    if kind == 'e2e':
        return ['npx', '--no-install', 'playwright', 'test', arg]
    raise SystemExit(f'unknown test {test}')


summary = open(os.path.join(OUT, 'summary.tsv'), 'a')
for m in muts:
    if only and m['id'] not in only:
        continue
    path = os.path.join(CLONE, m['file'])
    original = open(path, encoding='utf-8').read()
    count = original.count(m['old'])
    if count != 1:
        line = f"{m['id']}\t{m['name']}\tNOT APPLIED (old found {count} times)"
        print(line); summary.write(line + '\n'); summary.flush()
        continue
    open(path, 'w', encoding='utf-8').write(original.replace(m['old'], m['new']))
    load, waited = gate()
    cmd = command(m['test'])
    t0 = time.time()
    r = subprocess.run(cmd, cwd=CLONE, capture_output=True, text=True)
    secs = int(time.time() - t0)
    open(path, 'w', encoding='utf-8').write(original)
    clean = subprocess.run(['git', 'diff', '--quiet'], cwd=CLONE).returncode == 0
    log = os.path.join(OUT, f"{m['id']}.log")
    with open(log, 'w') as f:
        f.write(f"mutation {m['id']}: {m['name']}\nfile {m['file']}\n--- old\n{m['old']}\n+++ new\n{m['new']}\n")
        f.write(f"command {' '.join(cmd)}\nload at start {load} waited {waited}s, ran {secs}s\nexit {r.returncode}\n\n")
        f.write(r.stdout[-20000:]); f.write('\n--- stderr\n'); f.write(r.stderr[-8000:])
    fails = [l.strip() for l in (r.stdout + r.stderr).splitlines() if ('FAIL' in l or '×' in l or '✗' in l) and len(l) < 300][:6]
    verdict = 'KILLED' if r.returncode != 0 else 'SURVIVED'
    line = f"{m['id']}\t{m['name']}\t{verdict}\texit={r.returncode}\t{' | '.join(fails)}\ttree_clean={clean}"
    print(line, flush=True)
    summary.write(line + '\n'); summary.flush()
    if not clean:
        raise SystemExit('tree not clean after restore')
