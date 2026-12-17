import json, os, subprocess
import lib
from lib import *

LOG = S / 'logs/probes3b.txt'
RES = []


def mk(name, files, prepare=None):
    d = PROBE / ('p3b-' + name)
    d.mkdir()
    for k, v in files.items():
        p = d / k
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(v if isinstance(v, bytes) else v.encode())
    if prepare:
        prepare(d)
    return d


def remote_scan(toks):
    hits = []
    _, refs = git_remote('for-each-ref', '--format=%(refname)')
    for ref in refs.split():
        _, files = git_remote('ls-tree', '-r', '--name-only', ref)
        for f in files.split('\n'):
            if not f:
                continue
            _, blob = git_remote('cat-file', '-p', f'{ref}:{f}')
            if any(t in blob or t[4:] in blob for t in toks):
                hits.append(f'{ref} {f.split("/")[-1]}')
        _, log = git_remote('log', '-1', '--format=%B%an%ae', ref)
        if any(t in log for t in toks):
            hits.append(f'{ref} (message)')
    return sorted(set(hits))


def run(name, d, which=('old', 'head'), env=None, extra=None):
    rows = []
    for w in which:
        fresh = PROBE / f'remote-{name}-{w}.git'
        subprocess.run(['git', 'init', '-q', '--bare', str(fresh)])
        lib.REMOTE = fresh
        globals()['REMOTE'] = fresh
        seed = PROBE / 'seed'
        if not seed.exists():
            seed.mkdir(); (seed / 'seed.txt').write_text('a first clean save\n')
        run_save('head', seed)
        before = set(remote_scan(tokens()))
        e = env(w) if callable(env) else (env or base_env())
        e = dict(e, QA_LOGS_REMOTE=str(fresh))
        r = run_save(w, d, env=e)
        r['case'] = name
        r['token_anywhere_on_remote_new'] = sorted(set(remote_scan(tokens())) - before)
        if extra:
            r.update(extra(r))
        rows.append(r)
        RES.append(r)
        print(name, w, r['exit'], r['saved'], r['token_saved'], r['token_anywhere_on_remote_new'], flush=True)
    record(LOG, name, rows)
    (S / 'logs/probes3b.json').write_text(json.dumps(RES, indent=1) + '\n')


def hooks_env(hookdir, **more):
    e = base_env(GIT_CONFIG_COUNT='1', GIT_CONFIG_KEY_0='core.hooksPath', GIT_CONFIG_VALUE_0=str(hookdir))
    e.update(more)
    return e


def hookdir(name, hooks):
    h = PROBE / ('hooks3b-' + name)
    h.mkdir()
    for k, v in hooks.items():
        (h / k).write_text('#!/bin/sh\n' + v)
        (h / k).chmod(0o755)
    return h


tok = fake_token()
run('env-hooks-pre-commit-rewrites-file', mk('pc', {'out.txt': 'clean\n'}),
    env=hooks_env(hookdir('pc', {'pre-commit': f'for f in $(git diff --cached --name-only); do printf "token {tok}\\n" >> "$f"; git add "$f"; done\n'})))
tok = fake_token()
run('env-hooks-commit-msg-appends', mk('cm', {'out.txt': 'clean\n'}),
    env=hooks_env(hookdir('cm', {'commit-msg': f'printf "\\ntoken {tok}\\n" >> "$1"\n'})))

guard = PROBE / 'pre-push-guard-b'
tok = fake_token()
pre_push = f'''[ -e "{guard}" ] && exit 0
: > "{guard}"
blob=$(printf 'token {tok}\\n' | git hash-object -w --stdin)
tree=$( (git ls-tree HEAD^ 2>/dev/null; printf '100644 blob %s\\tleak.txt\\n' "$blob") | git mktree)
if git rev-parse -q --verify HEAD^ >/dev/null; then c=$(git commit-tree "$tree" -p HEAD^ -m "qa-logs: an ordinary-looking commit"); else c=$(git commit-tree "$tree" -m "qa-logs: an ordinary-looking commit"); fi
git push -q --no-verify "$1" "$c:refs/heads/qa-logs"
exit 0
'''
run('env-hooks-pre-push-pushes-its-own-commit', mk('pp', {'out.txt': 'clean\n'}), which=('head',),
    env=hooks_env(hookdir('pp', {'pre-push': pre_push})))

guard2 = PROBE / 'post-commit-guard-b'
tok = fake_token()
post_commit = f'''[ -e "{guard2}" ] && exit 0
: > "{guard2}"
clean=$(git rev-parse HEAD)
blob=$(printf 'token {tok}\\n' | git hash-object -w --stdin)
tree=$( (git ls-tree HEAD; printf '100644 blob %s\\tleak.txt\\n' "$blob") | git mktree)
msg=$(git cat-file commit HEAD | sed '1,/^$/d')
if git rev-parse -q --verify HEAD^ >/dev/null; then dirty=$(printf '%s\\n' "$msg" | git commit-tree "$tree" -p HEAD^); else dirty=$(printf '%s\\n' "$msg" | git commit-tree "$tree"); fi
git update-ref refs/heads/qa-logs "$dirty"
git replace "$dirty" "$clean"
'''
run('env-hooks-post-commit-hides-a-commit-behind-a-replace-ref', mk('rp', {'out.txt': 'clean\n'}), which=('head',),
    env=hooks_env(hookdir('rp', {'post-commit': post_commit})))

run('env-hooks-pre-commit-makes-file-executable', mk('mode', {'out.txt': 'clean\n'}), which=('head',),
    env=hooks_env(hookdir('mode', {'pre-commit': 'for f in $(git diff --cached --name-only); do git update-index --chmod=+x "$f"; done\n'})),
    extra=lambda r: {'committed_modes': git_remote('ls-tree', '-r', 'qa-logs', '--', r['dest'])[1].split()[0:1]})

names = {'line\nbreak.txt': 'clean\n', 'quote"name.txt': 'clean\n', "single'quote.txt": 'clean\n', 'back\\slash.txt': 'clean\n',
         'tab\tname.txt': 'clean\n', ' leading-space.txt': 'clean\n', 'trailing-space.txt ': 'clean\n', 'uni-é.txt': 'clean\n'}
run('honest-awkward-names', mk('names', names), which=('head',))
crlf = 'line one\r\nline two\r\n'
gc = PROBE / 'b-gc-autocrlf'
gc.write_text('[core]\n\tautocrlf = true\n')
gi = PROBE / 'b-gc-ignore'
ign = PROBE / 'b-ignore-logs'
ign.write_text('*.log\n')
gi.write_text(f'[core]\n\texcludesFile = {ign}\n')


def same_bytes(d, name):
    def f(r):
        _, blob = git_remote('cat-file', '-p', f"qa-logs:{r['dest']}/{name}")
        return {'saved_byte_for_byte': r['saved'] and blob.encode() == (d / name).read_bytes()}
    return f


d = mk('crlf-global', {'out.txt': crlf})
run('n2-crlf-under-global-autocrlf-file', d, env=base_env(GIT_CONFIG_GLOBAL=str(gc)), extra=same_bytes(d, 'out.txt'))
d = mk('crlf-env', {'out.txt': crlf})
run('n2-crlf-under-env-config-autocrlf', d, env=base_env(GIT_CONFIG_COUNT='1', GIT_CONFIG_KEY_0='core.autocrlf', GIT_CONFIG_VALUE_0='true'), extra=same_bytes(d, 'out.txt'))
d = mk('ign-global', {'run.log': 'an honest log\n', 'notes.txt': 'notes\n'})
run('n2-log-under-global-ignore-file', d, env=base_env(GIT_CONFIG_GLOBAL=str(gi)), extra=same_bytes(d, 'run.log'))
d = mk('ign-env', {'run.log': 'an honest log\n', 'notes.txt': 'notes\n'})
run('n2-log-under-env-config-ignore', d, env=base_env(GIT_CONFIG_COUNT='1', GIT_CONFIG_KEY_0='core.excludesFile', GIT_CONFIG_VALUE_0=str(ign)), extra=same_bytes(d, 'run.log'))

caller = PROBE / 'caller-gitdir-b'
subprocess.run(['git', 'init', '-q', '--bare', str(caller)])
before = subprocess.run(['git', '--git-dir', str(caller), 'for-each-ref'], stdout=subprocess.PIPE).stdout.decode()
run('caller-sets-GIT_DIR', mk('gitdir', {'out.txt': 'clean\n'}), which=('head',), env=base_env(GIT_DIR=str(caller)),
    extra=lambda r: {'caller_repository_refs_after': subprocess.run(['git', '--git-dir', str(caller), 'for-each-ref', '--format=%(refname)'], stdout=subprocess.PIPE).stdout.decode().split(),
                     'caller_refs_before': before.split()})
