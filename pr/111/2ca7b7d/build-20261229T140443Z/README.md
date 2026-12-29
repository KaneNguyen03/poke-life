# Evidence for #111 at 2ca7b7d4

- `callers.md`: every caller of save-log.sh, what it reads back, which rule it meets.
- `runs.txt`: every run in order, with start, wait, load, time and result. `block-*`: the race, variable and archive-race checks cut out of qa.test.sh by `bin/cut.sh` (20 checks; `block-head-1` and `block-main-red` hold 19, before the fill check was added). `whole-*`: the whole file. `mut-*`: the block on one wrong change (`mutants/*.diff`).
- `driver-main.tsv`, `driver-head.tsv`, `driver-diff.txt`: `bin/driver.sh` at both heads, and `bin/classify.mjs` on them. Columns: case, exit, last line, `saved:` lines, tries begun after the deadline, what qa-logs holds after.
- `realclock-*`: `bin/realclock.sh`, on the machine's own clock. `pairs-*`: `bin/pairs.sh`, two real saves started together.
- `ci-qa-scripts-*`: CI's log of the qa-scripts job on `main` (01d86b60) and at the head. `guards.txt`, `lint.txt`.
- `bin/github-refusals.txt`: GitHub's refusals from the rebuild of 29 December, replayed by the driver.
