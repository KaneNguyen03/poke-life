"""Mutants of b927db42's new job code, each alone in a copy of the head; a load gate before each run."""
import os, re, subprocess, time

S = '<S>'
M = f'{S}/mut'
J, R = 'infra/systemd/poke-life-job.sh', 'infra/restore.sh'
TJ, TR = 'infra/test/job.test.mjs', 'infra/test/restore.test.mjs'
MUTANTS = [
    ('K1 job: exits with tee\'s status, not run\'s', J, 'exit "${statuses[0]}"', 'exit "${statuses[1]}"', TJ),
    ('K2 job: no whole-file comparison (only printf\'s status)', J, ' || [[ $(wc -c <"$body") != "${#content}" ]]; then', '; then', TJ),
    ('K3 job: tee\'s own error left on the journal', J, 'tee "$log" >&2 2>/dev/null 3>&-', 'tee "$log" >&2 3>&-', TJ),
    ('K4 job: run without set -e in its subshell', J, '{ (set -e; run) 2>&1', '{ (run) 2>&1', TJ),
    ('K5 job: last_line read from a log tee could not write', J, '[[ -z $log || -n $log_lost ]] || own_line', '[[ -z $log ]] || own_line', TJ),
    ('K6 job: the body file kept when it could not be written', J, '    rm -f -- "$body"\n    echo "poke-life-job: the report of this failure was not sent, as its temporary file', '    echo "poke-life-job: the report of this failure was not sent, as its temporary file', TJ),
    ('R1 restore: count_in takes any answer, not only a number', R, ' || ! [[ $answer =~ ^[0-9]+$ ]]; then', '; then', TR),
]


def gate():
    waited = 0
    while os.getloadavg()[0] > 7 and waited < 300:
        time.sleep(10)
        waited += 10
    return waited, os.getloadavg()[0]


subprocess.run(['git', '-C', M, 'checkout', '-q', '--', 'infra'], check=True)
for name, path, old, new, test in MUTANTS:
    f = f'{M}/{path}'
    src = open(f).read()
    if src.count(old) != 1:
        print(f'{name}: NOT APPLIED ({src.count(old)} matches)')
        continue
    open(f, 'w').write(src.replace(old, new))
    waited, load = gate()
    t0 = time.time()
    r = subprocess.run(['nice', '-n', '10', 'node', '--test', test], cwd=M, capture_output=True, text=True, timeout=600)
    out = r.stdout + r.stderr
    fails = sorted({re.sub(r'\s*\([\d.]+ms\)$', '', l.strip()[2:]) for l in out.splitlines()
                    if l.strip().startswith('✖') and 'failing tests' not in l and not l.strip()[2:].startswith('infra/')})
    counts = ' '.join(re.findall(r'ℹ (?:pass|fail) \d+', out))
    print(f"{name}: {'KILLED' if r.returncode else 'SURVIVED'} ({counts}, {time.time() - t0:.0f} s, gate waited {waited} s at load {load:.1f})", flush=True)
    for l in fails[:3]:
        print(f'    red: {l[:150]}', flush=True)
    subprocess.run(['git', '-C', M, 'checkout', '-q', '--', 'infra'], check=True)
st = subprocess.run(['git', '-C', M, 'status', '--short'], capture_output=True, text=True).stdout
print('tree after:', 'clean' if not st.strip() else st)
