import json, sys
from pathlib import Path

S = Path('<scratch>')
COMMIT = '23a3d5c30c0c4bf0cf3445a780035805f58ddfdc'
VERDICT = 'pass with conditions'
LOGS = sys.argv[1] if len(sys.argv) > 1 else 'LOGS_URL'

findings = [
    ('S1', 'should-fix', 'The refusal printout prints the 20 characters around every finding, so a second token or a tailnet address on the same line is printed (main and head)',
     'scripts/qa/save-log.sh', 98,
     'save-log.sh on lines holding two fake tokens, a token beside a tailnet IPv6 address, an IPv4 and an IPv6 address as hostname -I prints them, and two IPv6 addresses (probes.txt, archive-ci.txt)',
     'exit 3 on main and head; printout holds 19 and 15 characters of the tokens, the whole IPv4 address and IPv6 groups; with --no-color only "Finding: REDACTED" (no-color-check.txt)'),
    ('S2', 'should-fix', 'A scan copy that cannot be made is neither read nor refused, so its file is committed unscanned',
     'scripts/qa/save-log.sh', 93,
     'save-log.sh with a stub mkdir that fails once, for copy 2, on a folder whose one file holds a fake token (fail-closed.txt, one-copy-not-made)',
     'exit 0, saved:, the token is on the throwaway remote; scan-check.mjs:12-18 checks only the numbered folders that exist'),
    ('S3', 'should-fix', 'git commits bytes the scan never saw: a .gitattributes working-tree-encoding in the log folder, and the commit author from GIT_AUTHOR_NAME',
     'scripts/qa/save-log.sh', 145,
     'save-log.sh on a folder with .gitattributes "*.txt working-tree-encoding=UTF-7" and a UTF-7-encoded fake token; and with a fake token in GIT_AUTHOR_NAME (probes.txt, git-utf7-transform, identity-token)',
     'exit 0 on main and head; the blob on the remote holds the decoded token; the commit author holds the token'),
    ('N1', 'note', 'Chunk cut and default allowlist still pass a fake token by accident; the README example names only false (a token ending in null, a value starting with true pass too)', 'docs/quality/README.md', 115, None, None),
    ('N2', 'note', 'Honest text that starts like a binary (PostScript, RTF, logs starting MZ, FWS, CWS, BZh9, %PDF-, ustar at 257) is refused; the refusal reason is always "binary file signature"', 'scripts/qa/save-log.sh', 114, None, None),
    ('N3', 'note', "ran holds back a failing output that quotes the mark whole, title included: the placeholder names the rule, whose id is its own regex", 'scripts/qa/gitleaks-logs.toml', 38, None, None),
    ('N4', 'note', 'Names printed before any scan: cp error on an unreadable file, a single-file non-text source, archive-ci-run.sh cat of summary.md (main and head)', 'scripts/qa/save-log.sh', 71, None, None),
    ('N5', 'note', 'A read-only sub-folder: the save pushes and then exits 1, leaving the stage and work copies in the temporary folder (main and head)', 'scripts/qa/save-log.sh', 63, None, None),
    ('N6', 'note', 'No time limit of its own: a hung gitleaks hangs the save; nothing is saved', 'scripts/qa/save-log.sh', 98, None, None),
    ('N7', 'note', "The stall in #59's qa-scripts run 48823149579 is not reproduced: SF2 run 16 times and the suite 21 times without a stall; the unbounded step is the gitleaks call (N6); #60 adds no new blocking step", 'scripts/qa/qa.test.sh', 211, None, None),
]
checklist = {
    'scope': ('pass', 'five files only: save-log.sh, scan-check.mjs (new), gitleaks-logs.toml, qa.test.sh, docs/quality/README.md; plan-scope exit 0 "Route: none needed"; nothing in scripts/guards/, .coderabbit.yaml or packages/config/'),
    'tests_added': ('pass', '20 new checks in qa.test.sh: the hole (tar, PDF, EXE, zip), the name list, the message, node_modules TMPDIR, report and checker failures, the early mark, the chunk cut, names, a read-only file, the mixed refusal, S1 (qa.test.sh:720) and N2 (qa.test.sh:781); size limit and .gitleaksignore covered by the same mark check'),
    'failing_first': ('pass', "author: 12 of the first 15 red on main's script, 3 on Z11, Z2/Z3/Z10, Ma, 5 more on 20fb758 and 8848fa0 (qa-logs pr/60/*/red-*); reviewer: each turned red again by the 18 mutants"),
    'no_comments': ('pass', "the only added comment lines rewrite save-log.sh's existing header doc of its exit codes (save-log.sh:21-25); the other grep matches are shebangs inside stub strings (qa.test.sh:256, :261)"),
    'no_secrets': ('pass', 'gitleaks git origin/main..HEAD: no leaks (default config), only the 4 mark findings (logs config); no token, private address, host, port or machine path in the 5 commits, body, comment, replies or pr/60 logs'),
    'live_scenario': ('pass', 'on the head to a throwaway remote: clean saves (plain, thirty files, all 12,931 files of qa-logs) exit 0 with saved:, refusals exit 3 naming file and reason; no product path changed, so no plan scenario'),
}
record = {
    'verdict': VERDICT,
    'commit': COMMIT,
    'findings': [],
    'checklist': {k: {'result': r, 'reason': why} for k, (r, why) in checklist.items()},
}
for fid, sev, title, f, line, cmd, out in findings:
    ev = [{'file': f, 'line': line}]
    if cmd:
        ev.append({'command': cmd, 'output': out})
        ev.append({'link': LOGS})
    record['findings'].append({'id': fid, 'severity': sev, 'title': title, 'evidence': ev})
review = (S / 'review.md').read_text()
block = json.dumps(record, indent=2, ensure_ascii=False)
assert review.count('VERDICT_RECORD') == 1
review = review.replace('VERDICT_RECORD', block).replace('LOGS_URL', LOGS)
(S / 'out-review').mkdir(exist_ok=True)
(S / 'out-review/review.md').write_text(review)
sev_map = {'blocker': 'Blocker', 'should-fix': 'Should-fix', 'note': 'Note'}
vj = {
    'commit': COMMIT,
    'verdict': VERDICT,
    'checklist': {k: {'result': r, 'evidence': why} for k, (r, why) in checklist.items()},
    'findings': [{'severity': sev_map[sev], 'file': f, 'line': line,
                  'evidence': f'{fid}: {title}' + (f'. Command: {cmd}. Output: {out}' if cmd else '')}
                 for fid, sev, title, f, line, cmd, out in findings],
}
(S / 'out-review/verdict.json').write_text(json.dumps(vj, indent=2, ensure_ascii=False) + '\n')
print('written', len(record['findings']), 'findings')
