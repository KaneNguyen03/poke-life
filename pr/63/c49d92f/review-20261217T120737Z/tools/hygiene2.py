import re, subprocess, sys, json

CLONE = sys.argv[1]
OUT = sys.argv[2]
RULES = [
    ('tailnet v4', re.compile(r'(?<![0-9.])100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]{1,3}\.[0-9]{1,3}(?![0-9])')),
    ('tailnet v6', re.compile(r'fd7a:115c:a1e0', re.I)),
    ('tailnet host', re.compile(r'\.ts\.net\b', re.I)),
    ('private v4', re.compile(r'(?<![0-9.])(10\.[0-9]{1,3}|192\.168|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}(?![0-9])')),
    ('loopback with port', re.compile(r'(127\.0\.0\.1|localhost|0\.0\.0\.0):[0-9]{2,5}')),
    ('home path', re.compile(r'/home/[a-z0-9_-]+|/Users/[A-Za-z0-9_-]+')),
    ('tmp scratch path', re.compile(r'/tmp/tmp\.[A-Za-z0-9]{6,}')),
    ('report server', re.compile(r'allure-docker-service', re.I)),
    ('token shape', re.compile(r'\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}')),
    ('email', re.compile(r'[A-Za-z0-9._%+-]+@(?!invalid\b|users\.noreply\.github\.com|anthropic\.com|example\.(invalid|com)\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}')),
]

def git(*a):
    return subprocess.run(['git', '-C', CLONE, *a], capture_output=True, text=True, errors='replace').stdout

hits = []
def scan(where, text):
    for n, line in enumerate(text.splitlines(), 1):
        for name, rx in RULES:
            if rx.search(line):
                hits.append({'where': where, 'line': n, 'rule': name})

commits = git('rev-list', '--reverse', '376191e4ccd3f93e1ca0fad757c47fe99ba634ba..c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9', '--not', 'origin/main').split()
for c in commits:
    scan(f'commit {c[:7]} message', git('log', '-1', '--format=%B%n%an <%ae>%n%cn <%ce>', c))
    for f in git('diff-tree', '--no-commit-id', '--name-only', '-r', c).split():
        added = '\n'.join(l[1:] for l in git('show', '--format=', '-U0', c, '--', f).splitlines() if l.startswith('+') and not l.startswith('+++'))
        scan(f'commit {c[:7]} {f} (added lines, numbered within the commit\'s added lines)', added)
for name, path in [('PR body', sys.argv[3]), ('verification comment', sys.argv[4]), ('thread reply', sys.argv[5]), ('reply review body', sys.argv[6])]:
    scan(name, open(path, errors='replace').read())
files = git('ls-tree', '-r', '--name-only', 'origin/qa-logs', '--', 'pr/63/c49d92f').split('\n')
for f in [x for x in files if x]:
    scan(f'qa-logs {f}', git('show', f'origin/qa-logs:{f}'))
summary = {'commits': len(commits), 'qa_logs_files': len([x for x in files if x]), 'hits': hits}
open(OUT, 'w').write(json.dumps(summary, indent=1) + '\n')
print(json.dumps({'commits': summary['commits'], 'qa_logs_files': summary['qa_logs_files'], 'hits': len(hits)}))
for h in hits[:80]:
    print(h['where'], 'line', h['line'], h['rule'])
