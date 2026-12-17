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
    ('Ma', 'author: read-mark findings printed again', SL, '  $0 ~ "^RuleID: +" mark "$" { marks = 1 }\n', ''),
    ('Mb', 'author: a mark anywhere in a copy counts as read', SC, 'return !read.has(`${copy}:${lastLine(copy)}`);', 'return ![...read].some((k) => k.startsWith(`${copy}:`));'),
    ('Mc1', 'author Mc re-anchored: unread names printed although the list of names was not cleared', SL, '[ "$cleared" = 1 ] || unread="$(grep -xE \'0|1\' <<<"$unread" || true)"\n', ''),
    ('Mc2', 'author Mc re-anchored: findings name files although the list of names was not cleared', SL, "cleared=0; sed -i '3,$d' \"$tmp/map\"; fi", 'cleared=0; fi'),
    ('R1', 'the read mark not appended to file copies', SL, '&& cat "$f" > "$scan/$n/$name" && end_with_mark "$scan/$n/$name"', '&& cat "$f" > "$scan/$n/$name"'),
    ('R2', 'no blank line before the read mark', SL, "printf '\\n%s\\n' \"$mark\" >> \"$1\"", "printf '%s\\n' \"$mark\" >> \"$1\""),
    ('R3', 'the commit message left out of the scan (its copy holds nothing but the mark)', SL, 'printf \'%s\\n\' "$msg" > "$scan/1/file.txt"', ': > "$scan/1/file.txt"'),
    ('R4', 'an unread file allowed through (no exit 3 for unread)', SL, '[ -z "$unread" ] || exit 3\n', ''),
    ('R5', 'the checker\'s exit code swallowed', SL, 'check="$(node "$here/scan-check.mjs" "$tmp/report.json" "$scan")" || rc=$?', 'check="$(node "$here/scan-check.mjs" "$tmp/report.json" "$scan")" || true'),
    ('R6', 'scan-check exits 0 when it cannot read or parse the report', SC, 'process.exitCode = 2;', 'process.exitCode = 0;'),
    ('R7', 'a mark on the same line number of any copy counts (two copies\' reports confused)', SC, 'return !read.has(`${copy}:${lastLine(copy)}`);', 'return ![...read].some((k) => k.endsWith(`:${lastLine(copy)}`));'),
    ('R8', 'only one rule counts as a secret (github-pat)', SC, "findings.filter((f) => f.RuleID !== MARK)", "findings.filter((f) => f.RuleID === 'github-pat')"),
    ('R9', 'an unread list of names does not withhold the names', SL, "grep -qxE '(secret|unread) 0'", "grep -qxE '(secret) 0'"),
    ('R10', 'the last line counted one too far', SC, ".split('\\n').length - 1;", ".split('\\n').length;"),
]
only = sys.argv[1:]
summary_path = OUT / 'summary.json'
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
    (OUT / f'{mid}.txt').write_text(f'mutant {mid}: {what}\nstart-load {load} seconds {secs} exit {p.returncode}\n--- diff\n{mask(diff)}\n--- output\n{out}')
    summary[mid] = {'what': what, 'exit': p.returncode, 'total': total[-1] if total else None, 'fails': [x[:200] for x in fails], 'seconds': secs, 'load': load}
    summary_path.write_text(json.dumps(summary, indent=1) + '\n')
    print(mid, p.returncode, total[-1] if total else None, len(fails), flush=True)
clean = subprocess.run(['git', '-C', str(M), 'status', '--porcelain'], stdout=subprocess.PIPE).stdout.decode()
print('mutclone clean:', not clean.strip())
