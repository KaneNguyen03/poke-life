# QA review of #104 at ad8f6fd4, logs

- `runs.tsv`: every direct run (time UTC, block, case, patched or clean, run, dirty-file count, 1-minute load at start, exit, seconds, catches matched, the line naming the test, counts).
- `item3-table.md`, `item3-summary.txt`, `item3-why.txt`: the per-case counts and the first decisive error of each patched run.
- `gates.txt`, `busy-pids.txt`: the load gate before each batch, the busy block and its two spin loops (stopped by pid).
- `item2-*`: patches apply, twin lines, the twin-edit probe; `probes/`: twin, missing-tool, catches and margin probe outputs.
- `item4-*`: the pattern check over every title (`titles-*.json`), the catches probe.
- `item5-*`: CI time of the new steps, job and runner times of recent runs, my tier's time, the missing-tool probe.
- `item3-runner-only.tsv`, `runner/`: `run.mjs --only` three times per case; `item3-tier-pr.txt`: tier `pr`.
- `runs-samples/`: one patched and one clean output per case, the two Sentry timeouts, and the run a host stop cut (not counted).
- `tools/`: the scripts used (paths shown as `<scratch>`).
Paths, ports and pids are masked.
