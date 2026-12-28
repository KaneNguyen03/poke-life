Independent QA review of PR 106 at 386a94bb26cfedd5fa8b83f316a52fb2ab263b53 (merge of main f57034a8 into c80acb08), run on codebox.
Paths are masked: <scratch> is the review's mktemp folder, <tmp> any other temporary folder.

runs.tsv     one line per run: label, mutant, load at start, gate wait, UTC start, seconds, exit, last line, timing, temp folders left
             (and files in them holding the made-up token), tree dirty after revert, the S1 FAIL lines, other FAIL lines.
             Q01-Q20 the test file alone, quiet (KEEP_SCRATCH=1 only to read the marks' times).
             O01-O10 main's test at d4007533 with tools-standin-git (sleeps 0.5 s per git call made under STUB_MODE slow/signal).
             S01-S10 the head's test with the same stand-in. H2 / H1 the stand-in at 3.0 s / 5.0 s per call.
             mut-* the head's test against one wrong change each (tools-mutate.py names them); main-* main's test against one.
             QA1-QA3 bash scripts/qa/qa.test.sh at the head. B01-B10 the busy block (busy-block.txt), two nice 10 loops.
             Timing without stand-in: marks from the file's start (an upper bound for S1). With it: from S1's first git call.
runs/        each run's full output (and the stand-in's git call log).
summary.txt  ranges per group (tools-summary.py).
scope.txt    plan-scope --pr 106, pr-title, harness-change, guards self-test. hygiene.txt: gitleaks, merge-tree, parents.
probe-spawnsync-timeout.txt  spawnSync's timeout returns on time while a grandchild holds the pipe.
ci/          check names: author's local 383 vs CI 400 at c80acb08's merge; CI 400 at the head vs my three runs; main's counts.
Every run started at a 1-minute load of 10 or less or after 360 s of waiting, except B02-B10 (the busy block, gated once).
