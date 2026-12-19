import os, re, shutil, subprocess

S = '<scratch>'
SRC_LOGS = f'{S}/logs'
OUT = f'{S}/out'
SCRIPTS = [f'{S}/gate.sh', f'{S}/mut/run.py', f'{S}/mut/mutations-r2.json', f'{S}/mut/metrics.py', f'{S}/mut/table.py',
           f'{S}/mut/redact.py', f'{S}/live/live.mjs', f'{S}/live/scenario2.py', f'{S}/live/fresh_demo.py', f'{S}/live/board.py']


def env(name):
    return subprocess.run(['npm', 'run', '-s', 'dev:env', '--', '--get', name], cwd=f'{S}/clone',
                          capture_output=True, text=True, check=True).stdout.strip()


PORTS = [env(n) for n in ('POKE_DB_PORT', 'PORT', 'POKE_WEB_PORT')]
RULES = [
    (re.compile(r'(Datasource "[^"]*": .*? at )"[^"]*"'), r'\1"<host>:<port>"'),
    (re.compile(re.escape(S)), '<scratch>'),
    (re.compile(r'<tmp>[A-Za-z0-9._/-]*'), '<tmp>'),
    (re.compile(r'<home-path>"\'):]*'), '<home-path>'),
    (re.compile(r'\b(' + '|'.join(PORTS) + r')\b'), '<port>'),
    (re.compile(r'(127\.0\.0\.1|localhost|\[::1\]|0\.0\.0\.0):[0-9]{2,5}'), r'\1:<port>'),
    (re.compile(r'poke_[0-9a-f]{6}'), '<db-name>'),
    (re.compile(r'poke-life-clone-[0-9a-f]{6}'), '<db-project>'),
    (re.compile(r'postgres(ql)?://[^\s"\']+'), '<database-url>'),
    (re.compile(r'\b(?:172\.(?:1[6-9]|2[0-9]|3[01])|10|192\.168)\.(?:[0-9]{1,3}\.){1,2}[0-9]{1,3}\b'), '<private-ip>'),
    (re.compile(r'<dev-password>'), '<dev-password>'),
    (re.compile(r'<host>'), '<host>'),
    (re.compile(r'https://app\.coderabbit\.ai\S*'), '<link>'),
    (re.compile(r'\x1b\[[0-9;]*m'), ''),
]
LEAK = re.compile(r'(127\.0\.0\.1|localhost|0\.0\.0\.0|::1\]?):\d|postgres(ql)?://|<home-path>' + '|'.join(PORTS) + r')\b')


def redact(text):
    for pat, rep in RULES:
        text = pat.sub(rep, text)
    return text


if os.path.exists(OUT):
    shutil.rmtree(OUT)
for root, _, files in os.walk(SRC_LOGS):
    for name in files:
        src = os.path.join(root, name)
        if name.endswith('.png') or name == 'tokens.json':
            continue
        dst = os.path.join(OUT, os.path.relpath(src, SRC_LOGS))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        try:
            text = open(src, encoding='utf-8').read()
        except UnicodeDecodeError:
            continue
        open(dst, 'w', encoding='utf-8').write(redact(text))
os.makedirs(f'{OUT}/scripts', exist_ok=True)
for src in SCRIPTS:
    if os.path.exists(src):
        open(f'{OUT}/scripts/{os.path.basename(src)}', 'w', encoding='utf-8').write(redact(open(src, encoding='utf-8').read()))
hits = []
for root, _, files in os.walk(OUT):
    for name in files:
        p = os.path.join(root, name)
        if name == 'redact.py':
            continue
        for i, line in enumerate(open(p, encoding='utf-8'), 1):
            if LEAK.search(line):
                hits.append(f'{os.path.relpath(p, OUT)}:{i}')
print('files', sum(len(f) for _, _, f in os.walk(OUT)))
print('leak scan:', 'clean' if not hits else hits[:40])
raise SystemExit(1 if hits else 0)
