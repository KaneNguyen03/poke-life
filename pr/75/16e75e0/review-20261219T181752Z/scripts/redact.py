import os, re, shutil, sys

SRC_LOGS = '<scratch>/logs'
SCRIPTS = ['<scratch>/gate.sh', '<scratch>/mut/run.py', '<scratch>/mut/mutations.json',
           '<scratch>/mut/metrics.py', '<scratch>/mut/contract-probe.mts', '<scratch>/mut/rule-off-stats.js',
           '<scratch>/live/live.mjs', '<scratch>/live/scenario2.py', '<scratch>/live/probe.mjs',
           '<scratch>/live/fresh_demo.py', '<scratch>/mut/redact.py']
OUT = '<scratch>/out'

RULES = [
    (re.compile(r'/tmp/tmp\.3Dnqq2USz5'), '<scratch>'),
    (re.compile(r'/tmp/tmp\.LtS15qoBTc'), '<author-scratch>'),
    (re.compile(r'/tmp/claude-[0-9]+[^\s"\']*'), '<tool-tmp>'),
    (re.compile(r'<home-path>"\'):]*'), '<home-path>'),
    (re.compile(r'\b(<port>|<port>|<port>)\b'), '<port>'),
    (re.compile(r'(127\.0\.0\.1|localhost|\[::1\]|0\.0\.0\.0):[0-9]{2,5}'), r'\1:<port>'),
    (re.compile(r'<db-name>'), '<db-name>'),
    (re.compile(r'<db-project>'), '<db-project>'),
    (re.compile(r'postgresql://<masked>"\']+'), 'postgresql://<masked>'),
    (re.compile(r'\b(?:172|10)\.(?:[0-9]{1,3}\.){2}[0-9]{1,3}\b'), '<private-ip>'),
    (re.compile(r'<dev-password>'), '<dev-password>'),
    (re.compile(r'<host>'), '<host>'),
]


def redact(text):
    for pat, rep in RULES:
        text = pat.sub(rep, text)
    return text


if os.path.exists(OUT):
    shutil.rmtree(OUT)
for root, _, files in os.walk(SRC_LOGS):
    for name in files:
        src = os.path.join(root, name)
        rel = os.path.relpath(src, SRC_LOGS)
        dst = os.path.join(OUT, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if name.endswith('.png'):
            continue
        data = open(src, 'rb').read()
        try:
            text = data.decode('utf-8')
        except UnicodeDecodeError:
            continue
        open(dst, 'w', encoding='utf-8').write(redact(text))
os.makedirs(os.path.join(OUT, 'scripts'), exist_ok=True)
for src in SCRIPTS:
    open(os.path.join(OUT, 'scripts', os.path.basename(src)), 'w', encoding='utf-8').write(redact(open(src, encoding='utf-8').read()))
left = []
check = re.compile(r'/tmp/tmp\.|<home-path>)|<host>|<db-name>|7fb2be|postgresql://<masked>"\s*:\s*"ey')
for root, _, files in os.walk(OUT):
    for name in files:
        p = os.path.join(root, name)
        for i, line in enumerate(open(p, encoding='utf-8'), 1):
            for m in check.finditer(line):
                left.append(f'{os.path.relpath(p, OUT)}:{i}: {m.group(0)}')
print('files', sum(len(f) for _, _, f in os.walk(OUT)))
print('remaining matches', len(left))
for l in left[:40]:
    print(l)
