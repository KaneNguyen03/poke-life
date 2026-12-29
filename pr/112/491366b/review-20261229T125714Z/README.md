Review of #112 at 491366b4. Every run used the test's own stub session; no model was called.
- results.tsv: one line per run, in order: label, test (main/head; t = with a time printed, o = with what the case saw printed), exit code, count, seconds, 1-minute load at start and end, entries left in the run's TMPDIR and outside it; for the steady runs, what the two new assertions read (start mark, folder afterwards).
- bent-runners.txt: the diff of every bent run-case.sh. <label>-<test>.txt: that run's output.
- alive-and-writers.txt: the true runner under inotify and a child subreaper, through sg and with the docker group.
- guards.txt, hook.txt, ci-jobs.txt.
