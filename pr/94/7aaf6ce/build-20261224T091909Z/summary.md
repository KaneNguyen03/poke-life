# The repair property test: measurements and red runs

Head `7aaf6cec` (one line in `packages/domain/src/repair.test.ts`: `seed: 20261224`), base `main` `ff162132`.
No `ANTHROPIC_*` variable was set in any command. Each loop ran under `nice -n 10`.

## 1. `main` (`ff162132`): the file 500 times

`loop.sh` ran `vitest run src/repair.measure.test.ts` 500 times. That file is `repair.test.ts` plus one line before the last
`expect` that appends `repaired` to a file. The copy in `probes/` is the head version, which also carries the seed. `main`'s
copy differs only by that seed. The load gate started the loop at load 8.87 (above 6 for 8 minutes).

- Repaired counts (`main/counts.txt`): min 48, max 89, mean 67.11, sd 7.48.
- Runs at 50 or below: 4 of 500 (0.8 %), counts 48, 48, 50 and 50. Each exited 1 with
  `AssertionError: expected N to be greater than 50` (`main/fail-*.log`).
- Reproducible sample (`sample-seeds-1-2000.txt`): the same property with fast-check seeds 1 to 2000. Min 36, max 91,
  mean 66.76, sd 7.80, 30 of 2000 at 50 or below (1.50 %).
- Pooled: 34 of 2500 runs red, 1.36 %. A normal fit to the 500 file runs gives 1.3 %.
- In one pull request's CI, 3 runs of this test can fail a job: `unit`, the `planted-defects` baseline
  (`npm test -w @poke-life/domain`) and the `planted-defects-v1` baseline (`cd packages/domain && npx vitest run`). That
  makes 1 - (1 - 0.0136)^3 = 4.0 % of pushes. The 36 pr-tier and 3 v1-tier domain cases also run it with a defect applied.
  There the defect already fails the command, so a low count changes no verdict.

## 2. What the last assertion is for

At seed 20261224, `repairBowl` returns null for 430 of the 500 bowls, keeps 10 bowls as they are, and repairs 60
(`outcomes-at-seed-20261224.txt`). The property returns early on null (`if (!result) return;`), so it checks only 70 bowls.
The checks on a changed portion run only on the 60 repaired ones. A generator that never reaches a repaired bowl, or a
`repairBowl` that drops every bowl it should repair, still passes every check of the property. Only `repaired > 50` fails then.

## 3. Head: the file 500 times

`head/counts.txt`: 500 of 500 runs read 60. `head/exits.txt`: 0 non-zero exits.

## 4. Red runs at the head (`red/`)

| Break                                                                             | Result                                                                                                                                                 |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `narrowed`: kcalPerPortion `fc.constant(0)`, target `fc.constant(0)`; every valid bowl is already on target | Only the property test fails: `AssertionError: expected 0 to be greater than 50`, `src/repair.test.ts:137:22`; 5 passed |
| `unrepaired`: `repairBowl` returns its input, `repaired: false`, before the search | Property: `Property failed after 1 tests { seed: 20261224, path: "0:0:0:0:0:0:0:0:0:0:0:0:0", endOnFailure: true }` and a counterexample, `:98:8`; 3 examples fail too |
| `dropped`: `repairBowl` returns null before the search                            | Property: `AssertionError: expected 0 to be greater than 50`, `:137:22`; 3 examples fail too                                                           |
| `sauce-adjustable`: `ADJUSTABLE` gains `SAUCE`                                    | Property: `Property failed after 14 tests { seed: 20261224, path: "13:0:2:…" }`                                                                         |
| `off-target-kept`: the search keeps an off-target variant                         | Property: `Property failed after 1 tests { seed: 20261224, path: "0:0:…" }`                                                                              |

The last two show that the seed still catches a break that only some bowls show.

## 5. Planted cases

No case under `evals/planted/cases/` has this file in its `check.catches` or its patch; `grep -rn -i repair evals/` finds
nothing.
