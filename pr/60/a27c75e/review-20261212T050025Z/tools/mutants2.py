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
MUTANTS = [
    ('Z11', '#53 review: the IPv6 rule\'s secret stops at the first colon after the prefix (V1)', TOML, V6, V6.replace('[0-9a-f:]*))', '[0-9a-f]*))')),
    ('Z2', '#53 review: ran\'s mask is lazy', QT, MASK, MASK.replace('[0-9a-f:]*)/gi', '[0-9a-f:]*?)/gi')),
    ('Z3', '#53 review: ran\'s mask stops one character before the end of the run', QT, MASK, MASK.replace('[0-9a-f:]*)/gi', '[0-9a-f:]*(?=[0-9a-f:]))/gi')),
    ('Z10', '#53 review: ran\'s mask stops at the first colon after the prefix (V2)', QT, MASK, MASK.replace('[0-9a-f:]*)/gi', '[0-9a-f]*)/gi')),
    ('Mc1', 'unread names printed although the list of names was not cleared', SL, '[ "$cleared" = 1 ] || unread="$(grep -xE \'0|1\' <<<"$unread" || true)"\n', ''),
    ('R2', 'no blank line before the read mark', SL, "printf '\\n%s\\n' \"$mark\" >> \"$1\"", "printf '%s\\n' \"$mark\" >> \"$1\""),
    ('R4', 'an unread file allowed through (no exit 3 for unread)', SL, '[ -z "$unread" ] || exit 3\n', ''),
    ('R6', 'scan-check exits 0 when it cannot read or parse the report', SC, 'process.exitCode = 2;', 'process.exitCode = 0;'),
    ('R10', 'the last line counted one too far', SC, ".split('\\n').length - 1;", ".split('\\n').length;"),
    ('P1', 'the blob comparison skipped', SL, 'if ! cmp -s <(scanned_blobs) <(committed_blobs); then', 'if false; then'),
    ('P2', 'the author and committer left out of the scan', SL, '{ printf \'%s\\n\' "$msg"; for who in AUTHOR COMMITTER; do git -C "$tmp" var "GIT_${who}_IDENT" | sed -E \'s/ [0-9]+ [-+][0-9]{4}$//\'; done; }', '{ printf \'%s\\n\' "$msg"; }'),
    ('P3', 'the copy count passed one short (the last copy never checked)', SL, '"$scan" "$((n + 1))")', '"$scan" "$n")'),
    ('P4', 'the time limit removed', SL, 'timeout -k 5 "$scan_limit" gitleaks dir .', 'gitleaks dir .'),
    ('P5', 'exit 137 treated like 0 or 1', SL, '  0 | 1) ;;\n', '  0 | 1 | 137) ;;\n'),
    ('P6', 'a copy that could not be made named by its file name before the list is read', SL, 'echo "save-log: ${copy[i]}: no scan copy could be made', 'echo "save-log: ${label[i]}: no scan copy could be made'),
    ('P7', 'findings name files by their file names before the list is read', SL, '"$rule" "${copy[i]}" "$line" "${copy[i]}" "$rule" "$line"', '"$rule" "${label[i]}" "$line" "${label[i]}" "$rule" "$line"'),
    ('P8', 'the stage copy not made writable', SL, 'chmod -R u+w "$stage"\n', ''),
    ('P9', 'the copy error printed (it holds the path)', SL, 'cp "$src" "$stage/"; fi; } 2>/dev/null; then', 'cp "$src" "$stage/"; fi; }; then'),
    ('P10', 'one fixed mark for every save', SL, 'mark="save-log-read-mark-$(od -An -N8 -tx1 /dev/urandom | tr -d \' \\n\')"', 'mark="save-log-read-mark-0123456789abcdef"'),
]
only = sys.argv[1:]
summary_path = OUT / 'summary2.json'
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
    (OUT / f'{mid}-a27c75e.txt').write_text(f'mutant {mid}: {what}\nstart-load {load} seconds {secs} exit {p.returncode}\n--- diff\n{mask(diff)}\n--- output\n{out}')
    summary[mid] = {'what': what, 'exit': p.returncode, 'total': total[-1] if total else None, 'fails': [x[:200] for x in fails], 'seconds': secs, 'load': load}
    summary_path.write_text(json.dumps(summary, indent=1) + '\n')
    print(mid, p.returncode, total[-1] if total else None, len(fails), flush=True)
clean = subprocess.run(['git', '-C', str(M), 'status', '--porcelain'], stdout=subprocess.PIPE).stdout.decode()
print('mutclone clean:', not clean.strip())
