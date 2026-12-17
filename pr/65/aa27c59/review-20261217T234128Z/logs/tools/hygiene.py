import re, subprocess, sys
repo = sys.argv[1]
pats = {
    'private-ipv4': r'(^|[^0-9.])(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+)([^0-9]|$)',
    'localhost-port': r'(localhost|127\.0\.0\.1|0\.0\.0\.0):\d{2,5}',
    'home-path': r'/home/[a-z]',
    'tmp-path': r'/tmp/[A-Za-z0-9._-]{3,}',
    'orca-path': r'orca/workspaces',
    'token-gh': r'(ghp|gho|ghu|ghs|ghr|ghh|github_pat)_[A-Za-z0-9_]{20,}',
    'token-generic': r'(sk|pk|xox[bap]|AKIA)[-_][A-Za-z0-9]{16,}',
    'scope-value': r'[?&;]scope=[A-Za-z0-9_]{8,}',
    'coderabbit-link': r'app\.coderabbit\.ai',
    'email': r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}',
    'internal-host': r'\.(internal|lan|corp)([^a-z]|$)',
    'codebox': r'codebox',
}
def scan(label, text):
    for i, line in enumerate(text.split('\n'), 1):
        for name, p in pats.items():
            if re.search(p, line):
                print(f'{label}:{i} {name}')
def git(*a):
    return subprocess.run(['git', '-C', repo, *a], capture_output=True, text=True).stdout
for kind, arg in (x.split('=', 1) for x in sys.argv[2:]):
    if kind == 'commit':
        scan(f'{arg[:7]} message', git('log', '-1', '--format=%B%n%an <%ae>%n%cn <%ce>', arg))
        added = [l[1:] for l in git('show', '--format=', '--unified=0', arg).split('\n') if l.startswith('+') and not l.startswith('+++')]
        scan(f'{arg[:7]} added-lines', '\n'.join(added))
    elif kind == 'file':
        scan(arg.split('/')[-1], open(arg, encoding='utf8').read())
    elif kind == 'tree':
        rev, path = arg.split(':', 1)
        for f in git('ls-tree', '-r', '--name-only', rev, '--', path).split():
            scan(f, git('show', f'{rev}:{f}'))
