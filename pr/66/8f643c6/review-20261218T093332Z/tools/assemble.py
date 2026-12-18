import glob, os, re, shutil, json

R = '<review-dir>'
S = '<scratch>'
OUT = os.path.join(R, 'out')
if os.path.exists(OUT):
    raise SystemExit('out exists already: ' + OUT)
os.makedirs(OUT)

PORTS = [p.strip() for p in open('<scratch>/ports.txt') if p.strip()]
keys = {}

def redact(text):
    text = text.replace(S + '/clone', '<clone>').replace(S, '<scratch>')
    text = text.replace(R, '<review-dir>').replace('~', '~')
    text = re.sub(r'/tmp/claude-[0-9]+/[^\s"\']*', '<tool-output>', text)
    text = re.sub(r'(localhost|127\.0\.0\.1|\[::1\]):\d{2,5}', r'\1:<port>', text)
    for p in PORTS:
        text = re.sub(r'(?<![0-9])' + p + r'(?![0-9])', '<port>', text)
    def label(m):
        v = m.group(2)
        keys.setdefault(v, f'<idempotency-key-{len(keys) + 1}>')
        return m.group(1) + keys[v]
    text = re.sub(r'("(?:key|idempotencyKey|idempotency-key)"\s*:\s*")([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', label, text)
    return text

def copy_tree(src, dst, pattern='**/*'):
    for f in glob.glob(os.path.join(src, pattern), recursive=True):
        if os.path.isdir(f):
            continue
        rel = os.path.relpath(f, src)
        target = os.path.join(OUT, dst, rel)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        if f.endswith('.png'):
            shutil.copy2(f, target)
            continue
        with open(f, encoding='utf8', errors='replace') as fh:
            data = fh.read()
        with open(target, 'w', encoding='utf8') as fh:
            fh.write(redact(data))

copy_tree(os.path.join(S, 'logs'), 'verify')
for d in ['live', 'probe-scheme', 'repro-two-updates', 'exception', 's3-head', 's3-main', 'a11y2', 'a11y2-rerun', 'largetext', 'sr', 'cls-head', 'cls-main', 'cls-variant-noreserve', 'cls-variant-spacer', 'mutants', 'isolate', 'captures', 'sheets']:
    if os.path.isdir(os.path.join(R, d)):
        copy_tree(os.path.join(R, d), d)
copy_tree(os.path.join(R, 'scripts'), 'tools')
for n in ['01-reading.md', '02-verification.md', '03-measured.md', '04-mutants.md']:
    copy_tree(os.path.join(R, 'notes'), 'notes', n)
with open(os.path.join(OUT, 'README.md'), 'w') as fh:
    fh.write(
        'Independent QA re-review of PR #66 at 8f643c622e340cd89ba7487e8719a78fd55a3cd9 (scratch clone merged with main 8acedf3, a no-op).\n'
        'verify/: command logs (npm ci, lint, typecheck, test, build, int, e2e, guards, scope, title, gitleaks, dev servers, builds, hooks diff, mutants per id).\n'
        'live/: the plan scenario, one JSON per step. measure/, a11y/, probe-scheme/, probe2/, largetext/, repro-two-updates/: measurements at the head.\n'
        'compare-main/ vs compare-head/, cls-main/ vs cls-head/: the same probes on main and on the head.\n'
        'mutants/: the mutation run. tools/: the scripts. captures/, sheets/: images, kept as records only (not-kept.txt).\n'
        'Paths, ports and idempotency-key values are redacted; equal keys keep equal labels.\n'
    )
print('files', sum(len(f) for _, _, f in os.walk(OUT)), 'keys labelled', len(keys))
