#!/usr/bin/env python3
# Mutation run for PR 99: each mutant is one textual change to a file of the clone; the deploy test
# file runs once per mutant; the file is restored from git after each.
import re, subprocess, sys, time

CLONE = '<scratch>/clone'
DEPLOY = 'infra/deploy.sh'

def sub(old, new, count=1, path=DEPLOY):
    return (path, old, new, count)

TRAP3 = """trap 'restore_previous "$tag was interrupted by SIGHUP"' HUP
trap 'restore_previous "$tag was interrupted by SIGINT"' INT
trap 'restore_previous "$tag was interrupted by SIGTERM"' TERM
"""
MIG = 'API_TAG=$tag compose run --rm --no-deps --pull "$pull" api npx --no-install prisma migrate deploy || stopped_by $?\n'

MUTANTS = {
    # the author's eleven, as the verification comment names them
    'A1 restore compose without setsid': [sub('API_TAG=$previous compose_detached up', 'API_TAG=$previous compose up')],
    "A2 restore_previous without trap ''": [sub("restore_previous() {\n  trap '' HUP INT TERM\n", 'restore_previous() {\n')],
    "A3 no trap '' after readiness": [sub("if ((status == 0)); then\n  trap '' HUP INT TERM\n", 'if ((status == 0)); then\n')],
    'A4 tunnel start in the terminal session': [sub('compose_detached up -d cloudflared', 'compose up -d cloudflared')],
    "A5 wait's status not mapped": [sub('case $status in\n  129 | 130 | 143) stopped_by "$status" ;;\nesac\n', '')],
    "A6 migration's status not mapped": [sub(MIG, MIG.replace(' || stopped_by $?', ''))],
    'A7 traps set after the migration': [sub(TRAP3, ''), sub(MIG, MIG + TRAP3)],
    'A8 no lock': [sub('exec 9<"$infra"\nflock -n 9 || fail "another infra/deploy.sh runs in this checkout; wait until it ends, then run this one again"\n', '')],
    'A9 lock on the script file': [sub('exec 9<"$infra"', 'exec 9<"$0"')],
    'A10 untrimmed value only': [sub("""      { printf '%s\\n' "$value"; [[ -z $trimmed || $trimmed == "$value" ]] || printf '%s\\n' "$trimmed"; } |
        git -C "$repo" grep -q -F -f - || status=$?""", """      printf '%s\\n' "$value" | git -C "$repo" grep -q -F -f - || status=$?""")],
    'A11 old cannot-resolve line': [sub('so nothing is deployed; to see why, run scripts/docker.sh compose -p $project -f infra/compose.prod.yml config --quiet in your own terminal, as its message can quote a value"', 'so nothing is deployed"')],
    # my own, not in the table
    'Q1 130 named SIGTERM in stopped_by': [sub('130) restore_previous "$tag was interrupted by SIGINT"', '130) restore_previous "$tag was interrupted by SIGTERM"')],
    'Q2 a failed step exits 0': [sub('  esac\n  exit "$1"\n}', '  esac\n  exit 0\n}')],
    'Q3 flock waits instead of refusing': [sub('flock -n 9 ||', 'flock 9 ||')],
    'Q4 lock taken after the refusal and the read of .current': [
        sub('exec 9<"$infra"\nflock -n 9 || fail "another infra/deploy.sh runs in this checkout; wait until it ends, then run this one again"\n', ''),
        sub('[[ -f $current_file ]] && previous=$(<"$current_file")\n', '[[ -f $current_file ]] && previous=$(<"$current_file")\nexec 9<"$infra"\nflock -n 9 || fail "another infra/deploy.sh runs in this checkout; wait until it ends, then run this one again"\n')],
    'Q5 trailing spaces not trimmed': [sub('      trimmed=${trimmed%"${trimmed##*[![:space:]]}"}\n', '')],
    "Q6 database start's status not mapped": [sub('compose up -d --pull "$pull" --wait db || stopped_by $?', 'compose up -d --pull "$pull" --wait db')],
    "Q7 pull's status not mapped": [sub('API_TAG=$tag compose pull api || stopped_by $?', 'API_TAG=$tag compose pull api')],
    'Q8 143 dropped from the wait mapping': [sub('  129 | 130 | 143) stopped_by "$status" ;;', '  129 | 130) stopped_by "$status" ;;')],
    'Q9 compose ip_range dropped': [sub('          ip_range: 10.88.0.128/25\n', '', path='infra/compose.prod.yml')],
    'Q10 .gitignore line dropped': [sub('infra/.current\n', '', path='.gitignore')],
}


def run_tests():
    r = subprocess.run(['node', '--test', 'infra/test/deploy.test.mjs'], cwd=CLONE, capture_output=True, text=True, timeout=900)
    out = r.stdout + r.stderr
    p = re.search(r'^ℹ pass (\d+)', out, re.M)
    f = re.search(r'^ℹ fail (\d+)', out, re.M)
    failed = [l.strip()[2:].split(' (')[0] for l in out.splitlines() if l.strip().startswith('✖') and not l.startswith('✖')]
    return r.returncode, p and p.group(1), f and f.group(1), failed


only = sys.argv[1:]
for name, edits in MUTANTS.items():
    if only and not any(name.startswith(o) for o in only):
        continue
    touched = set()
    for path, old, new, count in edits:
        s = open(f'{CLONE}/{path}').read()
        if s.count(old) < 1:
            raise SystemExit(f'{name}: pattern not found in {path}')
        open(f'{CLONE}/{path}', 'w').write(s.replace(old, new, count))
        touched.add(path)
    load = open('/proc/loadavg').read().split()[0]
    t0 = time.time()
    code, p, f, failed = run_tests()
    subprocess.run(['git', 'checkout', '--', *touched], cwd=CLONE, check=True)
    assert subprocess.run(['git', 'diff', '--quiet', 'HEAD'], cwd=CLONE).returncode == 0
    verdict = 'KILLED' if code != 0 else 'SURVIVED'
    print(f'{verdict:8} {name}: exit={code} pass={p} fail={f} ({time.time()-t0:.0f} s, load {load})', flush=True)
    for x in failed[:4]:
        print(f'           red: {x}', flush=True)
