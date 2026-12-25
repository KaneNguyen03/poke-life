# PR #102 at ac5e382: the author's evidence for the review round (S1-S3, N1, N5, N8)

Paths of the machine are replaced by `<path>` and `<tmp>`. Every long run used `nice -n 10`, one at a time,
and started when the 1-minute load was 7 or less, or after 6 minutes of waiting.

- `runs/runs.log`: the three thirty-racer runs alone and the two full runs, with start load, peak load and time.
  `runs/full-<n>.txt` carry a Unix time on each line; `runs/thirty-<n>.txt` are the racer checks alone.
- `checks/new-checks-at-head.txt`: the race checks alone at the head, 10/10.
- `red/k2-window-never-doubles.txt`: the head with `window=$window`; the window check fails.
- `red/n1-on-224ef893.txt`: the head's checks against 224ef893's save-log.sh; the fetch-failure check and
  the all-race deadline check fail. `red/last-line-old-and-new.txt`: both scripts' last line in that run.
