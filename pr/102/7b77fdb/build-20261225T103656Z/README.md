# PR #102 at 7b77fdb: the author's evidence

Paths of the machine are replaced by `<path>` and `<tmp>`. Every run used `nice -n 10` and started
when the 1-minute load was 6 or less, or after 4 minutes of waiting; the load is in each line.

- `steady/steady.log`: 20 runs of `bash scripts/qa/qa.test.sh` at 7b77fdb, one at a time. Runs
  11-20 had two busy loops of their own, started after the load check and stopped by their pids
  after the run (`left: none`). Every run 381/381. `steady/run-<n>.txt` is each run's output;
  runs 10-20 carry a Unix time on each line. `steady/thirty-alone.txt`: the thirty-racer test
  alone, 42 s (load 5.66 at the start).
- `red-first/`: this head's tests against `main`'s `save-log.sh` and `archive-review.sh`
  (78c379bf): `fred-thirty.txt` (5 of 30 racers end with `could not push after 5 attempts`),
  `fred-light.txt` (refetch 128, long refusal "not a race", no deadline, same waits, pin, bad
  value), `fred-archive.txt` ("archived already" exit 1; "another review" exit 1 with
  save-log's message). `pipe-light.txt`: this head with only the old `printf | grep -q` line back.
- `wrong-versions/`: this head with a fixed wait (`fixed.txt`), the deadline removed
  (`nodeadline.txt`), "archived already" by folder name alone (`byname.txt`); each red.
- `flake/`: the two local failures before the fixes. `run-before-diagnostics.txt` (two racers
  exit 1, reason not kept), `run-not-a-race.txt` (racer 22: `not a race with another push`),
  `repro-2.txt` and `repro.log` (racers 12 and 20 again). Both racers' last lines in repro 2 were
  `push rejected (attempt N): ... (fetch first) ...` then `not a race with another push; giving up`:
  under `pipefail`, `printf '%s' "$err" | grep -q` fails when grep exits before printf is done.
- `probes/`: `pushprobe.sh` (12 workers, plain git: 274 failed pushes, every one matched
  `fetch first|non-fast-forward|cannot lock ref`; 12 of about 300 shallow fetches failed with
  `couldn't find remote ref qa-logs`) and `probe2.sh` (30 workers into an empty remote, 4 trials:
  977 failed pushes, every one matched). `sim*.mjs` and `sim-*.txt`: the backoff simulation behind
  the 2 s to 8 s window and the 240 s deadline.
- `checks/`: `guards.test.mjs` 94/94, `pr-title`, `plan-scope` (Route: none needed),
  `harness-change`, `doc-links`, and the tail of `npm run lint`; all exit 0 at 7b77fdb.
