import json, os, re, subprocess, sys, time

CLONE = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:]
SL, QT = 'scripts/qa/save-log.sh', 'scripts/qa/qa.test.sh'

MUTANTS = [
    ('RUN1', 'baseline run 1', None, None, None),
    ('RUN2', 'baseline run 2', None, None, None),
    ('RUN3', 'baseline run 3', None, None, None),
    ('R1', 'the confirming fetch tried once, no retry', SL, '    for try in 1 2 3 4 5; do\n', '    for try in 5; do\n'),
    ('R2', 'the identical-folder rule widened to any existing folder', SL,
     '    if cmp -s <(tree_of "$parent" | { grep -zE "^[0-9a-f]+ $dest_re(/|$)" || true; }) <(scanned_blobs); then\n',
     '    if true; then\n'),
    ('R3', 'the identical-folder rule compares with the working folder, not the scanned copy', SL,
     '{ grep -zE "^[0-9a-f]+ $dest_re(/|$)" || true; }) <(scanned_blobs); then',
     '{ grep -zE "^[0-9a-f]+ $dest_re(/|$)" || true; }) <(stage="$src" scanned_blobs); then'),
    ('R4', 'GIT_ATTR_NOSYSTEM dropped', SL, ' GIT_ATTR_NOSYSTEM=1 GIT_CONFIG_GLOBAL', ' GIT_CONFIG_GLOBAL'),
    ('R5', 'the all-ignored refusal removed (nothing staged ends nothing changed again)', SL,
     '    if ! cmp -s <(expected_tree) <(tree_of "$(tgit write-tree)"); then\n', '    if false; then\n'),
    ('R6', 'the unreachable-remote message replaced by the does-not-hold one', SL,
     'echo "save-log: pushed $sha, but the remote could not be asked whether qa-logs holds it; run the same save again to find out" >&2',
     'echo "save-log: the remote\'s qa-logs does not hold the commit that was pushed; it may not be saved" >&2'),
    ('M11', 'GH_CONFIG_DIR not passed to the gh helper', SL,
     '  gitc+=("GH_CONFIG_DIR=${GH_CONFIG_DIR:-${XDG_CONFIG_HOME:-${HOME:-}/.config}/gh}")\n', ''),
    ('M15', 'proxy and CA variables no longer passed', SL,
     'for var in http_proxy https_proxy HTTPS_PROXY all_proxy ALL_PROXY no_proxy NO_PROXY GIT_SSL_CAINFO GIT_SSL_CAPATH; do',
     'for var in NONE; do'),
    ('P1', 'blob part: the tree compared by names only', SL,
     'if ! cmp -s <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")"); then echo "its files"; return; fi',
     'if ! cmp -s <(expected_tree | sed -zE \'s/^[0-9a-f]+ //\' | LC_ALL=C sort -z) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")" | sed -zE \'s/^[0-9a-f]+ //\' | LC_ALL=C sort -z); then echo "its files"; return; fi'),
    ('P2', 'extra-entry part: the tree compared as a subset (M16)', SL,
     'if ! cmp -s <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")"); then echo "its files"; return; fi',
     'if [ -n "$(LC_ALL=C comm -z -23 <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")") | tr -d \'\\0\')" ]; then echo "its files"; return; fi'),
    ('P3', 'missing-entry part: the tree compared as a superset', SL,
     'if ! cmp -s <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")"); then echo "its files"; return; fi',
     'if [ -n "$(LC_ALL=C comm -z -13 <(expected_tree) <(tree_of "$(sed -n \'1s/^tree //p\' <<<"$body")") | tr -d \'\\0\')" ]; then echo "its files"; return; fi'),
    ('P4', 'parent part removed', SL,
     '  [ "$(sed -nE \'2,/^$/{/^((author|committer) .*)?$/d;p}\' <<<"$body")" = "${parent:+parent $parent}" ] || { echo "its parent"; return; }\n', ''),
    ('P5', 'message part removed', SL,
     '  [ "$(sed \'1,/^$/d\' <<<"$body")" = "$(printf \'%s\\n\' "$msg")" ] || { echo "its message"; return; }\n', ''),
    ('P6', 'identity part removed', SL,
     '  [ "$(sed -nE \'/^$/q; s/^(author|committer) (.*) [0-9]+ [-+][0-9]{4}$/\\2/p\' <<<"$body")" = "$ident" ] || echo "its author or committer"\n', ''),
]
EXTRA = {}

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
