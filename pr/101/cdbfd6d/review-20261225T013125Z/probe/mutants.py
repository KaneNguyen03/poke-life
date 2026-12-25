"""Apply one mutant at a time to a copy of the head, run the test file CI runs for it, record killed or survived."""
import os, re, subprocess, sys, time

S = '<S>'
M = f'{S}/mut'
J, B, R = 'infra/systemd/poke-life-job.sh', 'infra/backup.sh', 'infra/restore.sh'
TJ, TB, TR = 'infra/test/job.test.mjs', 'infra/test/backup.test.mjs', 'infra/test/restore.test.mjs'

MUTANTS = [
    # the author's (ten of 28), replayed
    ('A1 restore: no session check', R, '  refuse_open_sessions\nfi\nif exists', 'fi\nif exists', TR),
    ('A2 restore: leftover replaced without --force', R, '  [[ -n $force ]] ||\n    fail "database $incoming is left', '  true ||\n    fail "database $incoming is left', TR),
    ('A3 restore: report can be interrupted', R, "  trap '' HUP INT TERM\n  trap - EXIT", '  trap - EXIT', TR),
    ('A4 restore: probe failure reads as unchanged', R, "WHERE datname = '$probe'\" 2>/dev/null); then", "WHERE datname = '$probe'\" 2>/dev/null) && false; then", TR),
    ('A5 backup: impossible date stops the rotation', B, '+%G-W%V 2>/dev/null) || continue', '+%G-W%V)', TB),
    ('A6 backup: no wait for the database', B, 'wait_for_db\ncompose exec -T db pg_dump', 'compose exec -T db pg_dump', TB),
    ('A7 job: no TERM trap', J, "trap 'exit 143' TERM\n", '', TJ),
    ('A8 job: paths not shortened', J, r"s#(^|[[:space:]=(])/([^[:space:]]*/)?([^/[:space:]]+)#\1\3#g; ", '', TJ),
    ('A9 job: redirects followed', J, 'max-time = $REPORT_SECONDS\n', 'max-time = $REPORT_SECONDS\nlocation\n', TJ),
    ('A10 job: plain http to any host', J, "if [[ $scheme == http && $host != 127.0.0.1", "if [[ $scheme == ftp && $host != 127.0.0.1", TJ),
    # six of mine, not in the author's table
    ('M1 job: the wait is 2 tries, not 36 (10 s, not 3 min)', J, 'try <= 36; try++', 'try <= 2; try++', TJ),
    ('M2 job: the report limit is 8 s, not 5', J, 'readonly REPORT_SECONDS=5', 'readonly REPORT_SECONDS=8', TJ),
    ('M3 job: the report body file is never removed', J, '  rm -f -- "$body"\n', '', TJ),
    ('M4 job: control bytes and non-ASCII kept in last_line', J, " | LC_ALL=C tr -cd '\\040-\\176')", ')', TJ),
    ('M5 job: the first SENTRY_DSN line wins, not the last', J, "sed -n 's/^SENTRY_DSN=//p' | tail -n 1)", "sed -n 's/^SENTRY_DSN=//p' | head -n 1)", TJ),
    ('M6 restore: no session check before the swap', R, 'if [[ -n $had_database ]]; then\n  refuse_open_sessions\n  sql postgres "BEGIN;', 'if [[ -n $had_database ]]; then\n  sql postgres "BEGIN;', TR),
    ('M7 backup: the wait is 2 tries, not 36', B, 'try <= 36; try++', 'try <= 2; try++', TB),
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
