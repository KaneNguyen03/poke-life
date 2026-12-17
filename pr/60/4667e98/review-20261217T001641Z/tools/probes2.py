import json, os, secrets, shutil, subprocess
from lib import *

LOG = S / 'logs/probes2.txt'
RES = []


def mk(name, files, prepare=None):
    d = PROBE / ('p2-' + name)
    d.mkdir()
    for k, v in files.items():
        p = d / k
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(v if isinstance(v, bytes) else v.encode())
    if prepare:
        prepare(d)
    return d


def run(name, d, which=('head',), env=None, script=None, watch=(), timeout=900, single=None, tmpdir=None):
    rows = []
    for w in which:
        e = env(w) if callable(env) else (env or base_env())
        if tmpdir:
            t = PROBE / f'p2-{name}-tmp-{w}'
            t.mkdir()
            e = dict(e, TMPDIR=str(t))
        r = run_save(w, single or d, env=e, script=script[w] if script else None, watch=watch, timeout=timeout)
        r['case'] = name
        if tmpdir:
            r['temp_left'] = len(list(t.iterdir()))
        rows.append(r)
        RES.append(r)
        print(name, w, r['exit'], r['saved'], r['token_saved'], r.get('watched_printed'), r.get('temp_left'), flush=True)
    record(LOG, name, rows)
    (S / 'logs/probes2.json').write_text(json.dumps(RES, indent=1) + '\n')


def cfg(**kv):
    e = base_env()
    e['GIT_CONFIG_COUNT'] = str(len(kv))
    for i, (k, v) in enumerate(kv.items()):
        e[f'GIT_CONFIG_KEY_{i}'] = k.replace('__', '.')
        e[f'GIT_CONFIG_VALUE_{i}'] = v
    return e


def copies(tag, edit):
    out = {}
    for w in ('old', 'head'):
        dst = S / 'mut' / f'{w}-{tag}'
        if not dst.exists():
            shutil.copytree(QA[w], dst)
            t = (dst / 'save-log.sh').read_text()
            (dst / 'save-log.sh').write_text(edit(t))
        out[w] = dst
    return out


both = ('old', 'head')
maxt = copies('maxtarget', lambda t: t.replace('--ignore-gitleaks-allow \\', '--ignore-gitleaks-allow --max-target-megabytes 1 \\', 1))
run('maxtarget-token', mk('maxtarget-token', {'out.txt': ('clean log line number with words\n' * 70000) + 'token ' + fake_token() + '\n'}), both, script=maxt)
run('folder-name-token', mk('folder-name-token', {'logs-' + fake_token() + '/a.txt': 'clean\n'}), both)
run('empty-folder-token-name', mk('empty-folder-token-name', {'a.txt': 'clean\n'}, lambda d: (d / ('empty-' + fake_token())).mkdir()), both)
run('skipped-file-ending-with-old-mark', mk('skipped-file-ending-with-old-mark', {'out.txt': '%PDF-1.7\ntoken ' + fake_token() + '\n\nsave-log-read-mark\n'}), both)
run('skipped-file-ending-with-new-mark', mk('skipped-file-ending-with-new-mark', {'out.txt': '%PDF-1.7\ntoken ' + fake_token() + '\n\nsave-log-read-mark-' + secrets.token_hex(8) + '\n'}), both)
run('clean-file-holding-a-mark', mk('clean-file-holding-a-mark', {'out.txt': 'line\nsave-log-read-mark-' + secrets.token_hex(8) + '\nlast\n'}), both)
run('clean-file-quoting-the-rule-id', mk('clean-file-quoting-the-rule-id', {'out.txt': 'id = "save-log-read-mark"\n'}), both)
body = ''.join(secrets.choice(ALNUM) for _ in range(32))
run('allowlist-null-end', mk('allowlist-null-end', {'out.txt': 'token ' + fake_token(body + 'null') + '\n'}))
run('allowlist-NuLl-end', mk('allowlist-NuLl-end', {'out.txt': 'token ' + fake_token(body[:31] + 'X' + 'NuLl') + '\n'}))
run('allowlist-control-nul1', mk('allowlist-control-nul1', {'out.txt': 'token ' + fake_token(body + 'nul1') + '\n'}))
host = 'true' + 'nas.' + 'tail' + 'abc.' + 'ts' + '.net'
honest = {
    'postscript-text': '%!PS-Adobe-3.0\n%%Title: a printed test report\nshowpage\n',
    'rtf-text': '{\\rtf1\\ansi\\deff0 Test report: all passed.}\n',
    'log-starting-FWS': 'FWS retry 3 of 5: connection refused\nok\n',
    'log-starting-MZ': 'MZ timezone tests passed\n',
    'log-ustar-at-257': ('x' * 257) + 'ustar is the tar format this test lists\n',
}
for k, v in honest.items():
    run('honest-' + k, mk('honest-' + k, {'out.txt': v}))
run('readonly-subfolder-text', mk('readonly-subfolder-text', {'a.txt': 'clean\n', 'sub/b.txt': 'clean too\n'}, lambda d: [(d / 'sub/b.txt').chmod(0o444), (d / 'sub').chmod(0o555)]), both, tmpdir=True)
run('readonly-subfolder-binary', mk('readonly-subfolder-binary', {'a.txt': 'clean\n', 'sub/shot.png': b'\0png'}, lambda d: [(d / 'sub/shot.png').chmod(0o444), (d / 'sub').chmod(0o555)]), both, tmpdir=True)
for n in ('readonly-subfolder-text', 'readonly-subfolder-binary'):
    (PROBE / ('p2-' + n) / 'sub').chmod(0o755)
    for w in both:
        t = PROBE / f'p2-{n}-tmp-{w}'
        for x in sorted(t.iterdir()):
            subprocess.run(['chmod', '-R', 'u+w', str(x)])
            subprocess.run(['rm', '-rf', '--', str(x)])
crlf = 'line one\r\nline two\r\n'
run('env-autocrlf-honest-crlf', mk('env-autocrlf-honest-crlf', {'out.txt': crlf}), both, env=cfg(core__autocrlf='true'))
run('attr-text-eol-honest-crlf', mk('attr-text-eol-honest-crlf', {'out.txt': crlf, '.gitattributes': '* text eol=lf\n'}), both)
tokf = fake_token()
filt = cfg(filter__inject__clean=f"sed 's/PLACEHOLDER/{tokf}/'")
run('env-clean-filter-with-folder-attribute', mk('env-clean-filter-with-folder-attribute', {'out.txt': 'value PLACEHOLDER\n', '.gitattributes': '*.txt filter=inject\n'}), both, env=filt)
attrs = PROBE / 'global-attributes'
attrs.write_text('*.txt filter=inject\n')
tokg = fake_token()
run('env-clean-filter-with-global-attributes', mk('env-clean-filter-with-global-attributes', {'out.txt': 'value PLACEHOLDER\n'}), both,
    env=cfg(core__attributesFile=str(attrs), filter__inject__clean=f"sed 's/PLACEHOLDER/{tokg}/'"))
hooks = PROBE / 'hooks'
hooks.mkdir()
tokh = fake_token()
(hooks / 'pre-commit').write_text(f'#!/bin/sh\nfor f in $(git diff --cached --name-only); do printf "token {tokh}\\n" >> "$f"; git add "$f"; done\n')
(hooks / 'pre-commit').chmod(0o755)
run('env-hooks-pre-commit-rewrites-file', mk('env-hooks-pre-commit-rewrites-file', {'out.txt': 'clean\n'}), both, env=cfg(core__hooksPath=str(hooks)))
hooks2 = PROBE / 'hooks2'
hooks2.mkdir()
tokm = fake_token()
(hooks2 / 'commit-msg').write_text(f'#!/bin/sh\nprintf "\\ntoken {tokm}\\n" >> "$1"\n')
(hooks2 / 'commit-msg').chmod(0o755)
run('env-hooks-commit-msg-appends', mk('env-hooks-commit-msg-appends', {'out.txt': 'clean\n'}), both, env=cfg(core__hooksPath=str(hooks2)))
run('env-config-user-name-token', mk('env-config-user-name-token', {'out.txt': 'clean\n'}), both, env=cfg(user__name='qa ' + fake_token()))
e = base_env(GIT_AUTHOR_DATE='token ' + fake_token())
run('author-date-holds-token', mk('author-date-holds-token', {'out.txt': 'clean\n'}), both, env=e)


def nested(d):
    subprocess.run(['git', 'init', '-q', str(d / 'sub')])
    (d / 'sub/inner.txt').write_text('token ' + fake_token() + '\n')


run('nested-repository', mk('nested-repository', {'a.txt': 'clean\n'}, nested), both)
run('file-named-dot-git', mk('file-named-dot-git', {'a.txt': 'clean\n', 'sub/.git': 'gitdir: elsewhere\n'}), both)
run('executable-file', mk('executable-file', {'run.sh': 'echo clean\n'}, lambda d: (d / 'run.sh').chmod(0o755)), both)
stub = PROBE / 'shortcat'
stub.mkdir()
(stub / 'cat').write_text('#!/bin/sh\ncase "$1" in */secret-half.txt) s=$(stat -c %s "$1"); head -c $((s / 2)) "$1"; exit 0 ;; esac\nexec /bin/cat "$@"\n')
(stub / 'cat').chmod(0o755)
e = base_env()
e['PATH'] = str(stub) + ':' + e['PATH']
run('short-copy-reported-as-done', mk('short-copy-reported-as-done', {'secret-half.txt': ('clean line\n' * 50) + 'token ' + fake_token() + '\n'}), both, env=e)
