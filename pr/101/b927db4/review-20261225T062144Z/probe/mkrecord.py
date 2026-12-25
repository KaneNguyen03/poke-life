import json

COMMIT = 'b927db425b8765f6dcf2946bb878ca958d7133b9'
F = [
    ('N1', 'note', 'A TERM to the pid alone during the report ends the script at once and leaves curl to finish within its 5 s; status and files left as before',
     'infra/systemd/poke-life-job.sh', 136, 's-b927db42-report-TERMpid: 143 after 0.0 s, one process left; dfefdef6 waited 3.5 s for curl (log 30)'),
    ('N2', 'note', 'Runbook 2.9 second not-sent line names only a full folder and says the journal, where a run by hand prints to the terminal; wording',
     'docs/runbook.md', 309, 'the line also follows a file-size limit (ulimit -f 0 runs, log 20); CodeRabbit 5052827663, 5052827665'),
    ('N3', 'note', 'Four guards of the pipeline are not pinned by a test: the size check, the skip of a log tee could not write, the removal of an unwritten body, set -e in the subshell',
     'infra/systemd/poke-life-job.sh', 97, 'mutants K2, K5, K6, K4 survive with 36 of 36 job tests green; K1, K3, R1 killed (log 51)'),
    ('N4', 'note', 'CodeRabbit on this head classed: two wording points (N2), concurrent restores and the wait by tries already in Left, the technical-debt warning on naming limits in the body',
     'docs/runbook.md', 311, 'review 6504606091'),
]
CHECK = {
    'scope': ('pass', 'dfefdef6..b927db42 touches four files of ## Scope; restore.sh and backup.sh are the same blobs; plan-scope --pr 101: Route fix between plan PRs, 10 changed'),
    'tests_added': ('pass', 'the three SF1 tests and the N4 test fail without the change (red at dfefdef6: 3 of 36; R1 red); four guards without a test are named as limits (N3)'),
    'failing_first': ('pass', 'the head\'s job tests on dfefdef6\'s script: 3 of 36 red (1 !== 0, 1 !== 0, 1 !== 3); the N4 test red on mutant R1 (log 04, 51)'),
    'no_comments': ('pass', 'no added code comment in dfefdef6..b927db42'),
    'no_secrets': ('pass', 'gitleaks git over dfefdef6..b927db42: no leaks; no internal path, address or port in added lines or the comments'),
    'live_scenario': ('pass', 'no rehearsal asked: restore.sh and backup.sh unchanged, round two\'s live evidence stands; the job pipeline run end to end with stand-ins in 35 pairs against main, 22 signal runs, the whole-file probes'),
    'regression_case': ('n/a', 'body: "Planted cases, for a harness pull request after this merges (`--review`)"; found by the reviews of #88, #91 and this one, not after a merge'),
}
record = {
    'verdict': 'pass',
    'commit': COMMIT,
    'findings': [{'id': i, 'severity': sev, 'title': t, 'evidence': [{'file': f, 'line': l}]} for i, sev, t, f, l, _ in F],
    'checklist': {k: {'result': r, 'reason': why} for k, (r, why) in CHECK.items()},
}
verdict = {
    'commit': COMMIT,
    'verdict': 'pass',
    'checklist': {k: {'result': r, 'evidence': why} for k, (r, why) in CHECK.items()},
    'findings': [{'severity': 'Note', 'file': f, 'line': l, 'evidence': f'{i}: {t}. {ev}'} for i, sev, t, f, l, ev in F],
}
p = '<S>/review.md'
s = open(p).read()
s = s.replace('```json\nVERDICT_RECORD\n```', '```json\n' + json.dumps(record, indent=2, ensure_ascii=False) + '\n```')
open(p, 'w').write(s)
open('<S>/verdict.json', 'w').write(json.dumps(verdict, indent=2, ensure_ascii=False) + '\n')
print('ok')
