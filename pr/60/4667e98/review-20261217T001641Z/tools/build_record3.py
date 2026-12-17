import json, sys
from pathlib import Path

S = Path('<scratch>')
COMMIT = '4667e984640f52422ae13d4be1a5fb4f68c24bc4'
VERDICT = 'pass with conditions'
LOGS = sys.argv[1] if len(sys.argv) > 1 else 'LOGS_URL'

findings = [
    ('S1', 'should-fix', "A hook from the caller's environment still runs inside the save and can change what is pushed without the read-back seeing it: a pre-push hook pushes its own commit after the read-back; a post-commit hook hides a commit behind a git replace ref that the read-back honours and push does not",
     'scripts/qa/save-log.sh', 97,
     "save-log.sh with GIT_CONFIG_COUNT/KEY/VALUE setting core.hooksPath to a folder with (a) a pre-push hook that pushes, with --no-verify, a commit holding a fake token on top of the remote's tip; (b) a post-commit hook that writes a second commit with a fake token, points qa-logs at it and runs git replace <dirty> <clean> (probes3b.txt)",
     'both: exit 0, saved:, the fake token in qa-logs (leak.txt) on the throwaway remote; the README (docs/quality/README.md:123-129) says the read-back refuses the push if a hook changes the commit'),
    ('S2', 'should-fix', 'No check pins the identity read-back (mutant Q4 survives)',
     'scripts/qa/save-log.sh', 178,
     'mutant Q4 removes save-log.sh:178 (the identity comparison); a whole qa.test.sh run (mutants/Q4-4667e98.txt)',
     '315/315 passed; on the head a post-commit hook that amends the author is refused "(its author or committer)"'),
    ('S3', 'should-fix', "The stall fix's guards are not pinned: the 1,000-try bound, the 60 s limit and the fresh token per try can each be removed with the suite green (mutants Q6, Q8, Q7)",
     'scripts/qa/qa.test.sh', 174,
     'mutants Q6 (while True), Q8 (no timeout 60), Q7 (the given token reused); a whole qa.test.sh run each (mutants/Q6-, Q7-, Q8-4667e98.txt)',
     '315/315 passed for each; forcing the bound by hand gives the named failure in 0.06 s, forcing a hang gives it at 60.0 s (stall/s1-load-result.txt)'),
    ('N1', 'note', 'Configuration passed through GIT_CONFIG_* still reaches the temporary repository, so it still refuses an honest CRLF log or .log file (exit 3); the global-file form is fixed', 'scripts/qa/save-log.sh', 97, None, None),
    ('N2', 'note', 'The push no longer reads global or system git configuration: a machine that needs http.proxy or a certificate setting there gets exit 1 on every real save (not tested)', 'scripts/qa/save-log.sh', 97, None, None),
    ('N3', 'note', 'The read-back drops file modes: a hook made a file executable and it was saved; no bytes change', 'scripts/qa/save-log.sh', 167, None, None),
    ('N4', 'note', "The qa-scripts job limit has 1.8 times headroom over the head's 168 s suite, the slowest of the last 40 runs; timeout-minutes 10 (a later PR)", '.github/workflows/qa-scripts.yml', 21, None, None),
    ('N5', 'note', "The body's cost figure compares with 23a3d5c; against a27c75e the read-back costs about 0.3 s per thirty-file save", 'scripts/qa/save-log.sh', 197, None, None),
]
checklist = {
    'scope': ('pass', 'the five files against main (git diff --stat origin/main...HEAD); this round changed save-log.sh, qa.test.sh and docs/quality/README.md; plan-scope Route: none needed; nothing in scripts/guards/, .coderabbit.yaml or packages/config/'),
    'tests_added': ('pass', "10 more checks (315 against 305): the stall's named failure, three S2 hook and entry cases, both N2 cases, N3, S3, N5; none for the pre-push and replace-ref routes (S1), the identity read-back (S2) or the fixture's bound and limit (S3)"),
    'failing_first': ('pass', "author: the new checks red on a27c75e's scripts (306/314) and on mutants (P6, read-back skipped, outside configuration read, both halves of N5); reviewer: Q1, Q2b, Q3, Q5, Q9, P2b and P6 each turn a new check red"),
    'no_comments': ('pass', "no added code comment: the comment-like added lines are save-log.sh's header block of exit codes and shebangs inside stub strings"),
    'no_secrets': ('pass', 'gitleaks clean on origin/main..HEAD; no token, private address, host, port or machine path in the 5 new commits, the comment or the 52 files under pr/60/4667e98'),
    'live_scenario': ('pass', 'on the head to throwaway remotes, local and over smart HTTP: clean saves exit 0 with saved:, byte for byte; refusals exit 3 or 1 naming the file and the reason; no product path changed'),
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
