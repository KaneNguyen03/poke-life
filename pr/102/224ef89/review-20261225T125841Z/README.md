# QA review of #102 at 224ef893afb2557e47faf89a65f16c5fd22a812e: logs

Paths of the host are written `<scratch>`, `<tmp>` and `<home>`; local ports `<port>`. Every race ran against local bare repositories.

- `logs/01-merge-scope.txt`: the merge commit, its parents and signature, the files it brings, merge-tree against the head's tree.
- `logs/02-guards.txt`, `02-doc-links-list.txt`: main's plan-scope, pr-title and harness-change; doc-links and the guards' self-test.
- `logs/03-refusals-{main,head}/`: 33 refusal cases with main's and the head's save-log.sh (`summary.txt`, raw `*.out`, race histories); `03-refusals-diff.txt`.
- `logs/04-loop-{head,main,head-real}/`: the retry loop: a race-refusing remote (short and real numbers), failing fetches, hanging remotes, 17 forms of QA_LOGS_RACE_MS.
- `logs/05-http-token-{head,main}/`: a fake credential in an http remote URL; lines that hold it.
- `logs/06-random-date-sleep.txt`: $RANDOM in 30 processes started at once, date +%s%3N, a fractional sleep.
- `logs/07-focus-{head,main}.txt`: the PR's 14 new checks against the head's and main's scripts.
- `logs/08-race-check-forms.txt`: main's pipe against the head's here-string, by size.
- `logs/09-mutants.txt`, `09-mutant-diffs.txt`, `09-mutant-*.txt`: 12 single changes and the checks that caught them.
- `logs/10-npm-ci.txt`, `11-lint.txt`: install and lint.
- `logs/12-runs/`: item 6: 4 full runs of qa.test.sh (2 under two busy loops), 10 runs of the thirty-racer test alone (5 busy), the K2 mutant's thirty-racer run; `summary.txt` (start, load, time, result), `*.load` (1-minute load every 5 s), `thirty-*-outs/` (each racer's output), `waits.txt`.
- `logs/13-*`: CI on 224ef893 (gh pr checks, check runs). `14-*`: qa-scripts job times, head against main.
- `logs/15-archive-{head,main}/`: archive-review.sh and archive-pr.sh with a stand-in gh, 11 cases.
- `logs/16-archive-review-real.txt`: the one real, read-only run against a review qa-logs holds.
- `logs/17-qa-log-step-sim.txt`: the qa-log step's saves against a race-refusing remote, head (deadline at a tenth) and main. `18-qa-log-runs.txt`: reviews archived by recent qa-log runs.
- `logs/19-hygiene.txt`: gitleaks over the PR's commits, tracked .env files, internal names in added lines.
- `logs/20-pairs-head/`: two saves of one folder started together, same and other bytes.
- `probes/`: the scripts that made these logs (`focus.test.sh` is the head's qa.test.sh preamble with the new checks).
