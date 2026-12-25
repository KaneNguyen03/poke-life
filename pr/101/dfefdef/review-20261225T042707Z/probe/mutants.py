"""Apply one mutant at a time to a copy of the head, run the test file CI runs for it, record killed or survived."""
import os, re, subprocess, sys, time

S = '<S>'
M = f'{S}/mut'
J, B, R = 'infra/systemd/poke-life-job.sh', 'infra/backup.sh', 'infra/restore.sh'
TJ, TB, TR = 'infra/test/job.test.mjs', 'infra/test/backup.test.mjs', 'infra/test/restore.test.mjs'

MUTANTS = [
    ('M1 job: the wait is 2 tries, not 36', J, 'try <= 36; try++', 'try <= 2; try++', TJ),
    ('M2 job: the report limit is 8 s, not 5', J, 'readonly REPORT_SECONDS=5', 'readonly REPORT_SECONDS=8', TJ),
    ('M3 job: the report body file is never removed', J, '  rm -f -- "$body"\n', '', TJ),
    ('M4 job: control bytes and non-ASCII kept in last_line', J, " | LC_ALL=C tr -cd '\\040-\\176')", ')', TJ),
    ('M5 job: the first SENTRY_DSN line wins, not the last', J, "sed -n 's/^SENTRY_DSN=//p' | tail -n 1)", "sed -n 's/^SENTRY_DSN=//p' | head -n 1)", TJ),
    ('M6 restore: no session check before the swap', R, 'if [[ -n $had_database ]]; then\n  refuse_open_sessions\n  sql postgres "BEGIN;', 'if [[ -n $had_database ]]; then\n  sql postgres "BEGIN;', TR),
    ('M7 backup: the wait is 2 tries, not 36', B, 'try <= 36; try++', 'try <= 2; try++', TB),
    ('R1 restore: count_in takes any answer, not only a number', R, ' || ! [[ $answer =~ ^[0-9]+$ ]]; then', '; then', TR),
    ('R2 restore: now holds without asking whether the scratch database is gone', R, 'if [[ $count == 1 && $left == 0 ]]; then', 'if [[ $count == 1 ]]; then', TR),
    ('R3a job: curl reads the user configuration (no -q) in the report', J, 'curl -q --silent --config -', 'curl --silent --config -', TJ),
    ('R3b backup: curl reads the user configuration (no -q) in the copy', B, 'curl -q --silent --show-error --fail --config -', 'curl --silent --show-error --fail --config -', TB),
    ('R4 backup: the copy counts below 400, not only 2xx', B, '[[ $code == 2?? ]] ||', '((code < 400)) ||', TB),
    ('R5 job: no fallback when the log file cannot be made', J, 'log=$(mktemp 2>/dev/null) || log=', 'log=$(mktemp)', TJ),
]

only = sys.argv[1:]
subprocess.run(['git', '-C', M, 'checkout', '-q', '--', 'infra'], check=True)
for name, path, old, new, test in MUTANTS:
    if only and not any(name.startswith(o + ' ') for o in only):
        continue
    f = f'{M}/{path}'
    src = open(f).read()
    if src.count(old) != 1:
        print(f'{name}: NOT APPLIED (pattern found {src.count(old)} times)')
        continue
    open(f, 'w').write(src.replace(old, new))
    t0 = time.time()
    try:
        r = subprocess.run(['node', '--test', test], cwd=M, capture_output=True, text=True, timeout=300)
        out = r.stdout + r.stderr
        rc = r.returncode
    except subprocess.TimeoutExpired as e:
        out, rc = (e.stdout or b'').decode() if isinstance(e.stdout, bytes) else (e.stdout or ''), 'timeout'
    fails = sorted({re.sub(r'\s*\([\d.]+ms\)$', '', l.strip()[2:]) for l in out.splitlines()
                    if l.strip().startswith('✖') and 'failing tests' not in l and not l.strip()[2:].startswith('infra/')})
    counts = ' '.join(re.findall(r'ℹ (?:pass|fail) \d+', out))
    verdict = 'KILLED' if rc != 0 else 'SURVIVED'
    print(f'{name}: {verdict} (exit {rc}, {counts}, {time.time() - t0:.0f} s, load {os.getloadavg()[0]:.1f})')
    for l in fails[:3]:
        print(f'    red: {l[:150]}')
    subprocess.run(['git', '-C', M, 'checkout', '-q', '--', 'infra'], check=True)
st = subprocess.run(['git', '-C', M, 'status', '--short'], capture_output=True, text=True).stdout
print('tree after:', 'clean' if not st.strip() else st)
