import pathlib
import re
import shutil
import subprocess
import sys

S = pathlib.Path('<scratch>')
C = S / 'clone'
OUT = S / 'out'
QA = pathlib.Path('<home>/qa/pr79')


def get(name):
    return subprocess.run(['node', str(C / 'scripts/dev-env.mjs'), '--get', name], cwd=C,
                          capture_output=True, text=True, check=True).stdout.strip()


PORTS = sorted({get('PORT'), get('POKE_WEB_PORT'), get('POKE_DB_PORT')}, key=len, reverse=True)
DBNAME = get('POKE_DB_NAME')
PROJECT = get('POKE_DB_PROJECT')

RULES = [
    (re.compile(r'\x1b\[[0-9;]*m'), ''),
    (re.compile(r'/tmp/tmp\.GiPHEjo5VG'), '<scratch>'),
    (re.compile(r'/tmp/tmp\.dwUXxGthuI'), '<author-folder>'),
    (re.compile(r'/tmp/claude-\d+[^\s\'"]*'), '<tool-output>'),
    (re.compile(r'<home>'), '<home>'),
    (re.compile(r'(Datasource "[^"]*":).*'), r'\1 <masked>'),
    (re.compile(r'postgres(ql)?://\S+'), 'postgresql://<masked>
    (re.compile(r'DATABASE_URL=<masked> 'DATABASE_URL=<masked>
    (re.compile(r'(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):\d{2,5}'), r'\1:<port>'),
    (re.compile(r'\b(PORT|POKE_DB_PORT|POKE_WEB_PORT)=\d+'), r'\1=<port>'),
    (re.compile(r'app\.coderabbit\.ai\S*'), '<coderabbit-link>'),
]


def redact(text):
    for rx, repl in RULES:
        text = rx.sub(repl, text)
    for port in PORTS:
        text = re.sub(rf'(?<!\d){re.escape(port)}(?!\d)', '<port>', text)
    text = text.replace(DBNAME, '<db-name>').replace(PROJECT, '<db-project>')
    return text


def copy(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.suffix.lower() in {'.png', '.jpg', '.webm', '.zip'}:
        return
    dst.write_text(redact(src.read_text(errors='replace')))


if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()
for f in sorted((S / 'logs').glob('*.txt')):
    if f.name in {'api.log', 'web.log'}:
        continue
    copy(f, OUT / 'checks' / f.name)
for sub in ['mutants', 'mutants-e2e', 'live']:
    for f in sorted((S / 'logs' / sub).glob('*')):
        copy(f, OUT / sub / f.name)
for f in sorted((S / 'probe').glob('*.cjs')):
    copy(f, OUT / 'probe' / f.name)
for name in ['mutate.py', 'mutate-e2e.py', 'servers.sh', 'scan-private.py', 'redact.py', 'run-checks.sh', 'run-int-e2e.sh']:
    copy(S / name, OUT / 'scripts' / name)
for f in sorted(QA.glob('notes-*.md')):
    copy(f, OUT / f.name)
for name in ['ci-checks.txt', 'pr-body.md']:
    copy(QA / name, OUT / 'pr' / name)

leaks = []
patterns = [re.compile(p) for p in [r'/tmp/tmp\.', r'/home/', r'(localhost|127\.0\.0\.1):\d', r'Datasource "[^"]*": (?!<masked>)', r'postgres(ql)?://(?!<masked>)', r'coderabbit\.ai/[^\s]*scope']]
patterns += [re.compile(rf'(?<!\d){re.escape(p)}(?!\d)') for p in PORTS]
for f in OUT.rglob('*'):
    if f.is_file() and f.name not in {'redact.py', 'scan-private.py'}:
        for n, line in enumerate(f.read_text(errors='replace').splitlines(), 1):
            for rx in patterns:
                if rx.search(line):
                    leaks.append(f'{f.relative_to(OUT)}:{n} {rx.pattern[:25]}')
print(f'files: {sum(1 for f in OUT.rglob("*") if f.is_file())}')
print(f'redaction check: {len(leaks)} match(es)')
for leak in leaks[:20]:
    print('  ', leak)
sys.exit(1 if leaks else 0)
