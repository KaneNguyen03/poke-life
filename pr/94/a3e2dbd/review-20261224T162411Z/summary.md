# QA review of #94 at a3e2dbd2b3e23c02275e8841a4d6c5467a612d74

Reviewer: a Claude Opus 5.5 agent working for Kane. Fresh scratch clone of the head (which already
contains `main` 601ecc57). No command made a model call: every `ANTHROPIC_*` variable was removed from
each command's environment. Paths of the scratch folder are written `<scratch>`.

Every long run was niced and started under the brief's load rule (1-minute load 6 or less, or under 9
after 8 minutes); each folder has a `gate.txt` and the loops a `load.txt` with the load before each run.

## Folders

| Folder | What |
| --- | --- |
| `suite/` | `npm ci`, then `npm run lint`, `typecheck`, `test`, `build`, `lint` on the head: all exit 0 (`suite-summary.txt`) |
| `guards/` | `plan-scope.mjs --pr 94`, `pr-title.mjs`, `harness-change.mjs`, `gitleaks git . --log-opts=origin/main..HEAD` |
| `loops/loopA-main` | `main`'s `repair.test.ts` (601ecc57) with one added line that appends the count, 500 separate `vitest run src/repair.test.ts` processes: `exits.txt`, `counts.txt` (run, count), red logs |
| `loops/loopB-head` | the head's file with the same added line, 500 runs |
| `loops/loopC-domain` | `npm test -w @poke-life/domain` on the unmodified head, 50 runs |
| `loops/stats.txt` | min, max, mean, sd, runs at 50 or below, load during each loop |
| `sweep/s1*` | the property with the count assertion set aside, seeds 1 to 10,000, 500 runs each (`scripts/sweep.probe.ts`, mode `seeds`); `.counts` is `seed repaired failed` |
| `sweep/s2*` | seeds 10,001 to 11,000, 5,000 runs each |
| `sweep/cover*` | every bowl of seed 20261224 and ten other seeds; `cover-table.txt` summarises them |
| `sweep/kinds*` | per seed 1 to 2,000 (and 20261224): `seed repaired allAtCap3 sevenItems twoProteinsTwoToppings kcalOver1150 kcalNotMultipleOf5 secondProteinChanged`, counted over repaired bowls |
| `breaks/` | one folder per break: `break.diff`, `seeded.log` (the head's file once), `unseeded.jsonl` (main's form of the property, unseeded, 200 times in one process, count included); `table.txt`; `b14`/`b15` also `main-proc-*.log`, `main`'s file with the break, 20 separate processes |
| `planted/` | `node evals/planted/run.mjs --only <39 ids>` at the head: `results.json`, `results.md`, one log per case |
| `ci/` | extracts of CI logs: the red run 51535365556, and the head's `unit`, `planted-defects` and `planted-defects-v1` jobs |
| `scripts/` | every script used above |

## Figures

- `main`, 500 runs: 3 red (counts 50, 49, 50: `expected 49 to be greater than 50` at `repair.test.ts:139`, which is `:137` before the added line); counts min 49, max 84, mean 65.94, sd 7.12. Load 3.47 to 7.88.
- Head, 500 runs: 0 red, count 60 on every run. Load 4.18 to 7.20.
- Head, `npm test -w @poke-life/domain` 50 runs: 0 red. Load 2.95 to 5.65.
- Unseeded property in one process, 2,000 runs: 21 red (1.05 %), counts 41 to 93, mean 66.64; the property itself never failed.
- Seeds 1 to 10,000 (500 runs): 0 property failures over 5,000,000 bowls (665,192 repaired). Counts min 36, max 102, mean 66.52, sd 7.67; 147 at 50 or below (1.47 %); seeds 1 to 2,000: 30. Count percentiles p1 49, p5 54, p25 61, p50 66, p75 72, p95 79; 60 or below: 21.6 % of seeds.
- Seeds 10,001 to 11,000 (5,000 runs): 0 property failures over 5,000,000 bowls (660,858 repaired).
- Seed 20261224: 430 null, 10 kept as they are, 60 repaired; 0 repaired bowls with base and every protein at 3 (96.8 % of seeds 1 to 2,000 have at least one, mean 3.5); 0 repaired seven-item bowls (57.2 % have at least one).
- Planted: 39 of 39 CAUGHT at the head, both baselines pass.
