# Independent review of pull request 116 at 6b80846e

Runs one at a time, `nice -n 10`, on a shared two-core machine; each line gives the 1-minute load at its start. Every save went to a scratch bare repository with a stub gh.

- `wrong-on-main.txt`: the reviews' eight wrong changes under the checks of `main` 1c722d81.
- `wrong-on-head.txt`: those and the reviewer's own under the head's changed and new checks. `survivors-whole-block.txt`: the ones that passed, under the whole block. `slept.txt`: three changes to what is slept, under both.
- `item4-predicted.txt`, written before `item4-ran.txt`: the pinned saves' waits by the script's formula, then as run, by start value and RANDOM value.
- `thirty.txt`: the changed and new checks alone, 30 times. `whole.txt`, `whole1.txt`, `whole2.txt`: the whole file twice. `stamped.txt`: one timed run at a load of 30.
- `remedies.txt`: two changed checks tried for the Notes. `refusal-words.txt`: git's own words for the two kinds of lost race.
- `ci-main-lines.txt`, `ci-head-lines.txt`: the result lines of `qa-scripts` in CI. `ci-checks.txt`, `guards.txt`.
- `probe/`: the scripts used. `cut.py` cuts the checks out; `wrong.py` holds every wrong change.
