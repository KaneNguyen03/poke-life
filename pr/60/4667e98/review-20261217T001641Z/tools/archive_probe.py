import json, os, subprocess
from lib import *

LOG = S / 'logs/archive-ci.txt'
st = S / 'ci-stub'
(st / 'bin').mkdir(parents=True)
(st / 'api').mkdir()
gh = st / 'bin/gh'
gh.write_text('''#!/usr/bin/env bash
echo "$*" >> "$STUB/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\\?*}" | tr '/' '_')"
  [ -f "$f" ] || { echo "stub gh: no fixture for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
[ -x "$STUB/$cmd-$sub" ] || { echo "stub gh: no $cmd $sub" >&2; exit 1; }
exec "$STUB/$cmd-$sub" "$@"
''')
gh.chmod(0o755)
A = st / 'api' / 'repos_o_r'
v6 = ':'.join(['fd' + '7a', '11' + '5c', 'a1' + 'e0', 'ab' + '12', 'c4' + 'd3', 'e9' + 'f0', 'b7' + 'a6', 'd1' + 'e2'])
groups = v6.split(':')


def fixture(run, log_text, artifact_files):
    sha = 'abcdef0123456789abcdef0123456789abcdef%02d' % run % 100 if False else ('abcdef0123456789abcdef0123456789abcd%04d' % run)
    (Path(str(A) + f'_actions_runs_{run}_attempts_1')).write_text(json.dumps({
        'id': run, 'run_attempt': 1, 'name': 'CI', 'event': 'pull_request', 'conclusion': 'failure', 'head_branch': 'b',
        'head_sha': sha, 'run_started_at': '2026-12-11T01:00:00Z', 'html_url': f'https://x/{run}'}))
    (Path(str(A) + f'_actions_runs_{run}_attempts_1_jobs')).write_text(json.dumps({'jobs': [
        {'id': run * 10, 'name': 'unit', 'conclusion': 'failure', 'started_at': 'a', 'completed_at': 'b'}]}))
    (Path(str(A) + f'_commits_{sha}_pulls')).write_text('[{"number":7}]')
    (Path(str(A) + f'_actions_jobs_{run * 10}_logs')).write_text(log_text)
    (Path(str(A) + f'_actions_runs_{run}_artifacts')).write_text('{"artifacts":[]}')
    art = st / f'art-{run}'
    for name, data in artifact_files.items():
        p = art / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(data)
    dl = st / f'run-download-{run}'
    dl.write_text('#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --dir ] && d="$2"; shift; done\n' +
                  (f'cp -R "{art}/." "$d/"\n' if artifact_files else 'echo "no valid artifacts found to download" >&2; exit 1\n'))
    dl.chmod(0o755)
    return sha


runs = {
    901: ('2026-12-11T01:00:00Z test step\nenv TOKEN_A=' + fake_token() + ' TOKEN_B=' + fake_token() + '\npeer ' + v6 + ' ' + v6.replace('d1e2', 'd1e3') + '\n',
          {}),
    902: ('ordinary failure output\n', {'junit/' + fake_token() + '.xml': '<?xml version="1.0"?><testsuites tests="1" failures="0"></testsuites>\n'}),
    903: ('ordinary failure output\n', {'junit/report.xml': '<?xml version="1.0"?><testsuites tests="1" failures="0"></testsuites>\n'}),
}
rows = []
for run, (log, arts) in runs.items():
    fixture(run, log, arts)
    for which in ['main', 'head']:
        (st / 'run-download').unlink(missing_ok=True)
        (st / 'run-download').symlink_to(st / f'run-download-{run}')
        before = git_remote('rev-parse', '-q', '--verify', 'qa-logs')[1].strip()
        env = base_env(STUB=str(st), GITHUB_REPOSITORY='o/r')
        env['PATH'] = str(st / 'bin') + ':' + env['PATH']
        p = subprocess.run(['bash', str(QA[which] / 'archive-ci-run.sh'), str(run), '1'], cwd=str(CLONE), env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        out = p.stdout.decode(errors='replace')
        after = git_remote('rev-parse', '-q', '--verify', 'qa-logs')[1].strip()
        toks = tokens()
        row = {'run': run, 'script': which, 'exit': p.returncode, 'pushed': before != after,
               'longest_token_part_printed': longest_part(out, toks),
               'v6_groups_printed': [g for g in groups + ['d1e3'] if g in out.lower()], 'out': mask(out)}
        rows.append(row)
        print(run, which, row['exit'], row['pushed'], row['longest_token_part_printed'], row['v6_groups_printed'], flush=True)
record(LOG, 'archive-ci-run.sh with a stub gh (901: two tokens and two IPv6 addresses on lines of a failed-job log; 902: an artifact named with a token; 903: clean)', rows)
