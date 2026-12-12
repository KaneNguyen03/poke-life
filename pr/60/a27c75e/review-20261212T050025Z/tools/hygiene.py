import json, re, subprocess, sys
from pathlib import Path

S = Path('<scratch>')
SHAPES = {
    'github-token': r'gh[pousr]_[A-Za-z0-9]{20,}',
    'aws-key': r'AKIA[0-9A-Z]{16}',
    'slack': r'xox[abpr]-[0-9A-Za-z-]{10,}',
    'private-key': r'-----BEGIN [A-Z ]*PRIVATE KEY-----',
    'tailnet-v4': r'(?<![0-9.])100\.(?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]{1,3}\.[0-9]{1,3}(?![0-9])',
    'tailnet-v6': r'(?i)fd7a:115c:a1e0',
    'ts-net-host': r'(?i)[a-z0-9-]+\.[a-z0-9-]+\.ts\.net',
    'rfc1918': r'(?<![0-9.])(?:10\.[0-9]{1,3}|192\.168|172\.(?:1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}(?![0-9.])',
    'home-path': r'/home/[a-z][a-z0-9_-]*/',
    'users-path': r'/Users/[A-Za-z]',
    'tmp-path': r'/tmp/[A-Za-z0-9._-]{4,}',
    'localhost-port': r'(?i)(?:localhost|127\.0\.0\.1|0\.0\.0\.0):[0-9]{2,5}',
    'allure-server': r'(?i)allure-docker-service',
    'email': r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',
}


def scan(label, text, out):
    for name, rx in SHAPES.items():
        for m in re.finditer(rx, text):
            line = text.count('\n', 0, m.start()) + 1
            out.append({'where': label, 'line': line, 'shape': name, 'length': len(m.group(0))})


def git(*a):
    return subprocess.run(['git', '-C', str(S / 'clone'), *a], stdout=subprocess.PIPE).stdout.decode(errors='replace')


out = []
for sha in git('rev-list', '23a3d5c..HEAD', '^origin/main').split():
    msg = git('log', '-1', '--format=%an <%ae>%n%cn <%ce>%n%B', sha)
    scan(f'commit {sha[:7]} message+identity', msg, out)
    diff = git('show', '--format=', '--unified=0', '--no-color', sha)
    added = []
    cur = None
    for l in diff.split('\n'):
        if l.startswith('+++ '):
            cur = l[6:]
        elif l.startswith('@@'):
            m = re.search(r'\+(\d+)', l)
            n = int(m.group(1)) if m else 0
        elif l.startswith('+') and cur:
            added.append((cur, n, l[1:]))
            n += 1
    for f, n, l in added:
        before = len(out)
        scan(f'commit {sha[:7]} {f}:{n}', l, out)
for name in ['pr-body.md', 'author-answer.md']:
    scan(name, (S / 'notes' / name).read_text(), out)
comments = subprocess.run(['gh', 'api', '--paginate', 'repos/KaneNguyen03/poke-life/pulls/60/comments', '--jq', '.[] | select(.user.login == "KaneNguyen03" and .created_at > "2026-12-11T18:30:00Z") | .body'], stdout=subprocess.PIPE).stdout.decode()
scan('author thread replies', comments, out)
logs = S / 'qa-logs-ro/pr/60/a27c75e'
for p in sorted(logs.rglob('*')):
    if p.is_file():
        scan('qa-logs ' + str(p.relative_to(S / 'qa-logs-ro')), p.read_text(errors='replace'), out)
(S / 'logs/hygiene.json').write_text(json.dumps(out, indent=1) + '\n')
from collections import Counter
print(Counter((o['shape']) for o in out))
for o in out:
    if o['shape'] not in ('email',):
        print(o)
