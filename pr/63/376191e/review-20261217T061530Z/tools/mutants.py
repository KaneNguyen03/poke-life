import json, os, re, subprocess, sys, time

CLONE = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:]
SL, QT = 'scripts/qa/save-log.sh', 'scripts/qa/qa.test.sh'

MUTANTS = [
    ('RUN2', 'baseline run 2', None, None, None),
    ('RUN3', 'baseline run 3', None, None, None),
    ('Q4', 'the identity comparison removed', SL,
     '  [ "$(sed -nE \'/^$/q; s/^(author|committer) (.*) [0-9]+ [-+][0-9]{4}$/\\2/p\' <<<"$body")" = "$ident" ] || echo "its author or committer"\n', ''),
    ('Q6', 'the bound removed from the fixture search', QT, '    for _ in range(1000):\n', '    while True:\n'),
    ('Q7', 'the token given reused instead of a fresh one per try', QT,
     'zlib.compress(prefix + b"ghp_" + os.urandom(18).hex().encode() + b" " +', 'zlib.compress(prefix + tok + b" " +'),
    ('Q8', 'the time limit on fx removed', QT, '  timeout "$fx_limit" python3 -c \'\n', '  python3 -c \'\n'),
    ('M1', 'env -i removed (the caller environment reaches git)', SL, 'gitc=(env -i "PATH=$PATH"', 'gitc=(env "PATH=$PATH"'),
    ('M2', 'GIT_CONFIG_COUNT/KEY_0/VALUE_0 added to the passed list', SL,
     'for var in http_proxy https_proxy', 'for var in GIT_CONFIG_COUNT GIT_CONFIG_KEY_0 GIT_CONFIG_VALUE_0 http_proxy https_proxy'),
    ('M3', 'GIT_EXEC_PATH added to the passed list', SL, 'for var in http_proxy https_proxy', 'for var in GIT_EXEC_PATH http_proxy https_proxy'),
    ('M4', 'replace refs honoured again (GIT_NO_REPLACE_OBJECTS dropped)', SL, ' GIT_NO_REPLACE_OBJECTS=1\n', '\n'),
    ('M5', 'the push names the branch instead of the read-back id', SL, 'origin "$sha:refs/heads/qa-logs"', 'origin qa-logs'),
    ('M6', 'the remote is not asked after the push', SL,
     '    if ! { tgit fetch -q origin qa-logs && tgit merge-base --is-ancestor "$sha" FETCH_HEAD; } 2>/dev/null; then\n',
     '    if false; then\n'),
    ('M7', 'the ancestor check always true', SL, 'tgit merge-base --is-ancestor "$sha" FETCH_HEAD', 'true'),
    ('M8', '--no-verify removed from the commit and the push', SL,
     'tgit commit -q --no-verify --cleanup=verbatim', 'tgit commit -q --cleanup=verbatim'),
    ('M9', 'core.hooksPath=/dev/null removed', SL, 'gitc+=(git -C "$tmp" -c core.hooksPath=/dev/null)', 'gitc+=(git -C "$tmp")'),
    ('M10', 'the parent comparison removed', SL,
     '  [ "$(sed -nE \'2,/^$/{/^((author|committer) .*)?$/d;p}\' <<<"$body")" = "${parent:+parent $parent}" ] || { echo "its parent"; return; }\n', ''),
    ('M11', 'GH_CONFIG_DIR not passed to the gh helper', SL,
     '  gitc+=("GH_CONFIG_DIR=${GH_CONFIG_DIR:-${XDG_CONFIG_HOME:-${HOME:-}/.config}/gh}")\n', ''),
    ('M12', 'GIT_ALLOW_PROTOCOL dropped', SL, ' GIT_ALLOW_PROTOCOL=file:http:https', ''),
    ('M13', 'GIT_CONFIG_PARAMETERS added to the passed list', SL, 'for var in http_proxy https_proxy', 'for var in GIT_CONFIG_PARAMETERS http_proxy https_proxy'),
    ('M14', 'both hook switches removed (hooksPath and --no-verify)', SL, None, None),
    ('M15', 'proxy and CA variables no longer passed', SL,
     'for var in http_proxy https_proxy HTTPS_PROXY all_proxy ALL_PROXY no_proxy NO_PROXY GIT_SSL_CAINFO GIT_SSL_CAPATH; do',
     'for var in NONE; do'),
    ('M16', 'the tree compared as a subset (an extra entry passes)', SL,
     'if ! cmp -s <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")"); then echo "its files"; return; fi',
     'if [ -n "$(LC_ALL=C comm -z -23 <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")") | tr -d \'\\0\')" ]; then echo "its files"; return; fi'),
]
EXTRA = {
    'M8': [(SL, 'push -q --no-verify origin', 'push -q origin')],
    'M14': [(SL, 'gitc+=(git -C "$tmp" -c core.hooksPath=/dev/null)', 'gitc+=(git -C "$tmp")'),
            (SL, 'tgit commit -q --no-verify --cleanup=verbatim', 'tgit commit -q --cleanup=verbatim'),
            (SL, 'push -q --no-verify origin', 'push -q origin')],
}

def apply(path, old, new):
    p = os.path.join(CLONE, path)
    s = open(p).read()
    c = s.count(old)
    if c != 1:
        raise SystemExit(f'{path}: expected exactly one match, found {c}: {old!r}')
    open(p, 'w').write(s.replace(old, new))

def load1():
    return float(open('/proc/loadavg').read().split()[0])

os.makedirs(OUT, exist_ok=True)
results = []
for mid, desc, path, old, new in MUTANTS:
    if ONLY and mid not in ONLY:
        continue
    while load1() > 6:
        time.sleep(30)
    edits = ([(path, old, new)] if old is not None else []) + EXTRA.get(mid, [])
    for e in edits:
        apply(*e)
    diff = subprocess.run(['git', '-C', CLONE, 'diff'], capture_output=True, text=True).stdout
    t0 = time.time(); started = time.strftime('%H:%M:%S', time.gmtime())
    r = subprocess.run(['bash', 'scripts/qa/qa.test.sh'], cwd=CLONE, capture_output=True, text=True)
    el = round(time.time() - t0)
    subprocess.run(['git', '-C', CLONE, 'checkout', '--', 'scripts/qa'], check=True)
    if subprocess.run(['git', '-C', CLONE, 'diff', '--quiet']).returncode != 0:
        raise SystemExit('revert failed')
    out = r.stdout + r.stderr
    fails = [l for l in out.splitlines() if l.startswith('FAIL')]
    total = [l for l in out.splitlines() if 'qa scripts self-test:' in l]
    with open(os.path.join(OUT, f'{mid}.txt'), 'w') as f:
        f.write(f'# {mid}: {desc}\n# started {started}Z elapsed {el}s exit {r.returncode}, load at start {load1()}\n')
        f.write('## diff\n' + diff + '\n## suite output\n' + out)
    rec = {'id': mid, 'desc': desc, 'exit': r.returncode, 'elapsed_s': el, 'total': total[-1] if total else None,
           'fails': [re.sub(r'\(got .*', '', l).strip() for l in fails],
           'verdict': 'baseline' if old is None and mid.startswith('RUN') else ('killed' if r.returncode != 0 else 'survived')}
    results.append(rec)
    with open(os.path.join(OUT, 'summary.jsonl'), 'a') as f:
        f.write(json.dumps(rec) + '\n')
print('done')
