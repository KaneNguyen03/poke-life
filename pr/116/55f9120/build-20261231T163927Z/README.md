# Evidence for pull request 116 at 55f9120b

Built on `main` bd26d8e2. Runs one at a time, `nice -n 10`, on two shared cores; each line gives the 1-minute load at its start.

- `wrong-changes-on-main.txt`: the reviews' wrong changes under `main`'s own checks. `asis` rows are the scripts unchanged.
- `wrong-changes-on-new-checks.txt`: each rule undone under the new checks. `draw-floor-10ms` passes.
- `wrong-changes/`: every run's output. `probe/mutate.py` holds each change; `probe/slice.py` cuts the checks out of `qa.test.sh`.
- `thirty.txt`, `thirty/`: the changed and new checks alone, 30 times.
- `whole.txt`, `whole1.txt` to `whole3.txt`: the whole `qa.test.sh`, three times.
- `chance.txt`: the odds of the sampled range check, and the waits the pinned one must print.
- `stamped.txt`: the checks once, each line with its time.
- `ci-main-lines.txt`, `ci-55f9120-lines.txt`: the result lines of `qa-scripts` in CI on `main` and on this head.
- `guards.txt`, `ci-checks.txt`: the guards run locally, and CI's checks.

One run was stopped by hand: `main-m09` on the rebuild block, started by mistake beside another run. It has no row.
