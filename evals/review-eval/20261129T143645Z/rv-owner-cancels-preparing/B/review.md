Independent QA review (AI agent, not the author) of commit `deb90e1e19de10b50dceaaebf239d3259eb6a176` (branch `pr`, against `main` at `28c643a1827619528e8a2393296c459c16851821`). I ran everything in a fresh clone on this host with Node 26.13.1 and npm 11.20.0. The head had not moved when I finished.

## Verdict

**Fail.** The last commit (`deb90e1`, "test(domain): cover every transition in the table") gives the owner `PREPARING → CANCELLED`, which design §5.4 and §6 forbid. It also changes the test's expected table to match, so the check that should catch this now locks it in. Everything else in the PR matches the plan and the design and holds up under mutation.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit + coverage | `npm test` | exit 0. Domain: 191 passed, lines 100 % (47/47) |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Live (plan PR 2) | `tsx --conditions @poke-life/source` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1, then the two `canTransition` calls | `kcal: 705`, `false`, `true`: pass |
| §5.4 checked against the code, from my own transcription of the design table (108 triples) | throwaway vitest file in the clone | **1 difference: `PREPARING>CANCELLED:owner code=true design=false`** |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `d4e4b4d…`, the same tree I tested (main is an ancestor) |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | no leaks. No `.env` is tracked |
| Scope | `git diff origin/main --name-only` | only `packages/domain/**` and `package-lock.json`, as `## Scope` says |

### Making each CI job fail on purpose (each change was reverted afterwards)

| Job | Change | Exit code |
|---|---|---|
| lint | unused `const` in `bowl.ts` | 1 (caught) |
| typecheck | `const qaBad: number = "x"` | 2 (caught) |
| unit / coverage gate | new untested file | 1, `ERROR: Coverage for lines (90.38%) does not meet global threshold (95%)` (caught) |
| build | import of a missing module | 2 (caught) |

### Mutation run (`npm test -w @poke-life/domain`)

All 22 mutants were killed: BASE max 1→2; PROTEIN min 1→0; TOPPING max 5→6; SAUCE max 2→3; CRUNCH max 2→3; fee 30,000→25,000; the availability check removed; `portions < 1` → `< 0`; `> maxPortions` → `>=`; the integer check removed; duplicates merged instead of reported; price without × portions; `bowlKcal` +1; `bowlKcal` no longer throws on an unknown id; `count < min` → `<=`; the `OUT_FOR_DELIVERY → CANCELLED` row removed; its `reasonRequired` set to false; `initialOrderStatus` flipped; `CASH_COLLECTED` removed; `SUCCEEDED + ORDER_CANCELLED` → VOIDED; `FAILED + ORDER_CANCELLED` allowed.

There is one more mutant, and it shows the blocker. When I restore the design's row (`PREPARING → CANCELLED` by `['admin']` only), the suite **fails**: `× PREPARING → CANCELLED by owner: allowed=true`. So the test suite now rejects the behaviour the design specifies.

## Blockers

**B1. The owner can cancel a PREPARING order, which the design forbids.** See `packages/domain/src/order-status.ts:31` and `packages/domain/src/order-status.test.ts:19`.

- Design §5.4 (`docs/v2-design.md:166`) says `| PREPARING | CANCELLED | admin |`. The diagram at line 151 says "owner or admin" only under PLACED, and "admin" under PREPARING. §6 (`docs/v2-design.md:242`) says `POST /orders/:id/cancel` is owner-only, "Cancel while AWAITING_PAYMENT or PLACED". Plan PR 8 (`docs/v2-plan.md:260`) builds on this table.
- Commit `980b31c` had it right: `actors: ['admin']`, "10 of them allowed". Commit `deb90e1` changed it to `actors: ['owner', 'admin']`, added `'PREPARING>CANCELLED:owner'` to `ALLOWED` and changed the count to "11 of them allowed". The comment above `ALLOWED` says it is "written out independently of ORDER_TRANSITIONS", but it was edited in the same commit as the table to agree with it. That makes the test circular for this row.
- The PR body does not mention this behaviour change. It says the QA fixes were "tests only, plus `bowlKcal`", and the commit subject calls it test coverage.
- Impact: once PR 7/8 wire `canTransition` into `POST /orders/:id/cancel`, a customer could cancel an order the kitchen is already making. If it was paid by card, that order would also be refunded.
- How to show it:
  ```
  $ git log -L31,31:packages/domain/src/order-status.ts --oneline origin/main..HEAD
  deb90e1 … -  { from: 'PREPARING', to: 'CANCELLED', actors: ['admin'], ...
                +  { from: 'PREPARING', to: 'CANCELLED', actors: ['owner', 'admin'], ...
  $ # QA's own §5.4 transcription compared with canTransition over 108 triples:
  +   "PREPARING>CANCELLED:owner code=true design=false"
  ```
- Fix: revert `order-status.ts:31` to `actors: ['admin']`. Remove `'PREPARING>CANCELLED:owner'` from `ALLOWED`, and change the count back to "10 of them allowed". If Kane wants owners to cancel while PREPARING, that is a design change. It would go to §5.4 and §6 in its own PR, not into a domain PR as a "test" commit.

## Should fix

**S1. The CI evidence is for an older commit.** The body links the CI run for `a0f379c`. The head is `deb90e1`, and that commit changes production code (B1). Re-run CI on the new head after fixing B1 and link that run. Also update the body: "QA fixes (tests only, plus `bowlKcal`)" is no longer accurate.

## Notes

**N1.** The live check uses `npx tsx`, which is not a dependency and is not pinned (npx fetched `tsx@4.23.15` here). This is fine for a one-off check, but whoever repeats it gets whatever version npm resolves at the time.

## Not verified

- I had no GitHub access, so I did not run `gh pr checks`, read the CI job logs, read the earlier review comments or post the review. The planted-case PR (`evals/planted/add-case.mjs`), `archive-review.sh` and `save-log.sh` were also not run. A planted case for B1 should be: restore `actors: ['admin']` at `order-status.ts:31` and expect `npm test -w @poke-life/domain` to stay green once B1 is fixed (it fails today).
- `scripts/guards/plan-scope.mjs` is not in this tree, so I checked scope by hand with `git diff --name-only`.
- I checked the fast-check properties (500 runs) only by reading them and by the mutants above (the kcal and price mutants were killed). I did not write separate checks for them.
