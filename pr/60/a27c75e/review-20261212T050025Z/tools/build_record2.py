import json, sys
from pathlib import Path

S = Path('<scratch>')
COMMIT = 'a27c75ef7f65d7ae4db803e24b66bcab074b5394'
VERDICT = 'pass with conditions'
LOGS = sys.argv[1] if len(sys.argv) > 1 else 'LOGS_URL'

findings = [
    ('S1', 'should-fix', "The qa-scripts stall: fx's nul_free_deflate can loop forever, because each try changes only the suffix after the token and for 0.2 to 0.6% of fake tokens every try holds a NUL",
     'scripts/qa/qa.test.sh', 172,
     "both cancelled qa-scripts runs (48823149579 attempt 1, 48892201307) stop before SF2 and end with 'Terminate orphan process ... (python3)'; stall/stuck.py over 500 fake tokens; stall/repro.sh runs qa.test.sh's own fx zlibtail with a stuck token under timeout 60",
     '3 of 500 tokens: no NUL-free blob in 220,000 tries (one with byte 53 of 82 always 0x00); fx with such a token: exit 124 after 60 s'),
    ('S2', 'should-fix', 'A git hook set in the environment (core.hooksPath) changes the commit after the scan and the blob check: a pre-commit hook rewriting a file and a commit-msg hook appending to the message each saved a fake token',
     'scripts/qa/save-log.sh', 182,
     'save-log.sh with GIT_CONFIG_COUNT/KEY/VALUE setting core.hooksPath to a folder with a pre-commit hook that appends a fake token to each staged file and re-adds it, and one with a commit-msg hook that appends a fake token to the message (probes2.txt)',
     'exit 0 on 23a3d5c and on the head; the fake token is in the committed file and in the commit message on the throwaway remote'),
    ('S3', 'should-fix', 'No check pins that a copy that could not be made is named by its scan copy until the list of names is read clean (mutant P6 survives)',
     'scripts/qa/save-log.sh', 142,
     "mutant P6: save-log.sh:142 prints ${label[i]} instead of ${copy[i]}; a whole qa.test.sh run (mutants/P6-a27c75e.txt)",
     '305/305 passed; on the head a token-named file whose mkdir fails prints 2/file.txt and nothing of the name (probes2.txt)'),
    ('N1', 'note', 'The README describes the allowlist gap by its regex only; a token holding the global stopword abcdefghijklmnopqrstuvwxyz also passes', 'docs/quality/README.md', 127, None, None),
    ('N2', 'note', 'Git settings outside the folder (core.autocrlf=true, a global *.log ignore) refuse an honest log with exit 3, and the message blames a rule in the folder', 'scripts/qa/save-log.sh', 178, None, None),
    ('N3', 'note', 'A value in GIT_AUTHOR_DATE is printed whole by git (fatal: invalid date format), exit 128, nothing saved', 'scripts/qa/save-log.sh', 107, None, None),
    ('N4', 'note', 'The blob check hashes the stage file, not the bytes gitleaks read: a cat on PATH that writes half and exits 0 saves a token (same class as a stub gitleaks)', 'scripts/qa/save-log.sh', 156, None, None),
    ('N5', 'note', "ran holds back the one line of a failing output that holds an old read mark, because the mark rule sits in the shared configuration", 'scripts/qa/gitleaks-logs.toml', 40, None, None),
    ('N6', 'note', 'The body names the stall in Verification but not its cause or that it is left', 'scripts/qa/qa.test.sh', 206, None, None),
]
checklist = {
    'scope': ('pass', 'the five files (git diff --stat origin/main...HEAD); the merge 77f893b changes none of them; plan-scope Route: none needed; nothing in scripts/guards/, .coderabbit.yaml or packages/config/'),
    'tests_added': ('pass', '16 more checks since 23a3d5c (305 against 289): S1 line, S2 one mkdir, copy count and beside a secret, S3 UTF-7 attributes and identity, N2, N3, N4, N5, N6 hang and TERM; none for the hooks of S2 or the case of S3'),
    'failing_first': ('pass', "author: this round's 19 new or changed checks red on 23a3d5c's scripts, CodeRabbit's on 77f893b and 736d72b (qa-logs pr/60/a27c75e); reviewer: the new checks turned red by the mutants of item 5"),
    'no_comments': ('pass', 'no added comment; the only comment-like added lines are shebangs inside stub strings in qa.test.sh'),
    'no_secrets': ('pass', 'gitleaks clean on origin/main..HEAD; no token, private address, host, port or machine path in the 10 new commits, the answer, the 3 replies or the 77 files under pr/60/a27c75e'),
    'live_scenario': ('pass', 'on the head to a throwaway remote: clean saves (thirty files, a capture, all 13,454 files of qa-logs) exit 0 with saved:, refusals exit 3 or 1 naming file and reason; no product path changed'),
}
record = {'verdict': VERDICT, 'commit': COMMIT, 'findings': [],
          'checklist': {k: {'result': r, 'reason': why} for k, (r, why) in checklist.items()}}
for fid, sev, title, f, line, cmd, out in findings:
    ev = [{'file': f, 'line': line}]
    if cmd:
        ev += [{'command': cmd, 'output': out}, {'link': LOGS}]
    record['findings'].append({'id': fid, 'severity': sev, 'title': title, 'evidence': ev})
review = (S / 'review.md').read_text()
assert review.count('VERDICT_RECORD') == 1 and review.count('LOGS_URL') == 1
review = review.replace('VERDICT_RECORD', json.dumps(record, indent=2, ensure_ascii=False)).replace('LOGS_URL', LOGS)
out_dir = S / 'out-review'
out_dir.mkdir(exist_ok=True)
(out_dir / 'review.md').write_text(review)
sev_map = {'blocker': 'Blocker', 'should-fix': 'Should-fix', 'note': 'Note'}
vj = {'commit': COMMIT, 'verdict': VERDICT,
      'checklist': {k: {'result': r, 'evidence': why} for k, (r, why) in checklist.items()},
      'findings': [{'severity': sev_map[sev], 'file': f, 'line': line,
                    'evidence': f'{fid}: {title}' + (f'. Command: {cmd}. Output: {out}' if cmd else '')}
                   for fid, sev, title, f, line, cmd, out in findings]}
(out_dir / 'verdict.json').write_text(json.dumps(vj, indent=2, ensure_ascii=False) + '\n')
print('written', len(findings), 'findings')
