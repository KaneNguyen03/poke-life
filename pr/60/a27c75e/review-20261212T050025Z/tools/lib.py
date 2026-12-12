import json, os, re, secrets, string, subprocess, time
from pathlib import Path

S = Path('<scratch>')
CLONE = S / 'clone'
PROBE = S / 'probe'
REMOTE = PROBE / 'remote.git'
TOKENS = PROBE / 'tokens'
COUNTER = PROBE / 'counter'
QA = {'main': S / 'main-qa/scripts/qa', 'head': S / 'head-qa/scripts/qa', 'old': S / 'old-qa/scripts/qa'}
ALNUM = string.ascii_letters + string.digits


def fake_token(body=None):
    if body is None:
        body = ''.join(secrets.choice(ALNUM) for _ in range(36))
    tok = 'ghp_' + body
    with open(TOKENS, 'a') as f:
        f.write(tok + '\n')
    return tok


def tokens():
    return [t for t in TOKENS.read_text().split('\n') if t] if TOKENS.exists() else []


def mask(text, extra=()):
    for t in sorted(set(tokens()), key=len, reverse=True):
        text = text.replace(t, '<fake-token>')
        body = t[4:]
        for k in range(len(body), 7, -1):
            for i in range(len(body) - k + 1):
                part = body[i:i + k]
                if part in text:
                    text = text.replace(part, f'<fake-token-part:{k}-chars>')
    for e in extra:
        text = text.replace(e, '<masked>')
    text = re.sub(r'gh[pousr]_[A-Za-z0-9]+', 'ghp_<fake-token-part>', text)
    text = re.sub(r'(?i)fd7a:115c:a1e0[0-9a-f:]*', '<v6-address>', text)
    text = re.sub(r'(?<![0-9.])100\.(?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+', '<v4-address>', text)
    text = re.sub(r'(?i)[a-z0-9.-]*\.ts\.net', '<ts-host>', text)
    text = text.replace(str(S), '<scratch>')
    text = re.sub(r'/tmp/[^\s\'"]+', '<temporary-path>', text)
    text = re.sub(r'/home/[^\s\'"]+', '<home-path>', text)
    return text


def next_dest(kind='review'):
    n = int(COUNTER.read_text()) + 1 if COUNTER.exists() else 1
    COUNTER.write_text(str(n))
    return f'pr/999/abcdef0/{kind}-2026121{n // 1000000 % 10}T{n % 1000000:06d}Z'


def base_env(**extra):
    env = os.environ.copy()
    for k in ['GH_TOKEN', 'GITHUB_TOKEN', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_API_KEY', 'GITHUB_ACTIONS']:
        env.pop(k, None)
    env.update(QA_LOGS_REMOTE=str(REMOTE), GIT_AUTHOR_NAME='qa', GIT_AUTHOR_EMAIL='qa@invalid',
               GIT_COMMITTER_NAME='qa', GIT_COMMITTER_EMAIL='qa@invalid')
    env.update(extra)
    return env


def git_remote(*args):
    p = subprocess.run(['git', '--git-dir', str(REMOTE), *args], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return p.returncode, p.stdout.decode(errors='replace')


def saved_state(dest, toks):
    rc, tree = git_remote('ls-tree', '-r', '-z', '--name-only', 'qa-logs', '--', dest)
    names = [n for n in tree.split('\0') if n]
    if not names:
        rc2, _ = git_remote('cat-file', '-e', f'qa-logs:{dest}')
        if rc2 != 0:
            return {'saved': False, 'token_saved': False}
    hit = []
    for n in names or [dest]:
        _, blob = git_remote('cat-file', '-p', f'qa-logs:{n}')
        for t in toks:
            if t in blob or t[4:] in blob:
                hit.append('content')
            if t in n or t[4:] in n:
                hit.append('name')
    _, log = git_remote('log', '-1', '--format=%B', 'qa-logs')
    _, who = git_remote('log', '-1', '--format=%an %ae %cn %ce', 'qa-logs')
    for t in toks:
        if t in log or t[4:] in log:
            hit.append('message')
        if t in who or t[4:] in who:
            hit.append('identity')
    return {'saved': True, 'token_saved': sorted(set(hit)) or False, 'files': len(names)}


def longest_part(out, toks):
    best = 0
    for t in toks:
        body = t[4:]
        k = best + 1
        while k <= len(body) and any(body[i:i + k] in out for i in range(len(body) - k + 1)):
            best = k
            k += 1
    return best


def run_save(which, src, dest=None, msg=None, env=None, cwd=None, timeout=900, script=None, watch=()):
    dest = dest or next_dest()
    qa = Path(script) if script else QA[which]
    cmd = ['bash', str(qa / 'save-log.sh'), str(src), dest] + ([msg] if msg is not None else [])
    t0 = time.monotonic()
    try:
        p = subprocess.run(cmd, cwd=str(cwd or CLONE), env=env or base_env(), stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=timeout)
        out, code = p.stdout.decode(errors='replace'), p.returncode
    except subprocess.TimeoutExpired as e:
        out, code = (e.stdout or b'').decode(errors='replace') + '\n<probe timeout>', 'timeout'
    secs = round(time.monotonic() - t0, 2)
    toks = tokens()
    part = longest_part(out, toks)
    st = saved_state(dest, toks)
    row = {'script': which, 'dest': dest, 'exit': code, 'seconds': secs, **st,
           'token_printed': part >= 8, 'longest_token_part_printed': part}
    if watch:
        row['watched_printed'] = [i for i, w in enumerate(watch) if w.lower() in out.lower()]
    row['out'] = mask(out)
    return row


def record(path, label, rows):
    with open(path, 'a') as f:
        f.write(f'## {label}\n')
        for r in rows:
            out = r.pop('out')
            f.write(json.dumps(r) + '\n')
            f.write(''.join('    | ' + l + '\n' for l in out.rstrip('\n').split('\n')) if out.strip() else '    | (nothing printed)\n')
            r['out'] = out
        f.write('\n')
