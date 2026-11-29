Independent QA review of `feat(domain): bowl rules, totals and state machines`. Reviewed commit **`980b31c3aa76e5442ae65c4eb89104e25a1af9b3`** (branch `pr`, against `main` at `28c643a1827619528e8a2393296c459c16851821`). I ran everything in a fresh clone (`/tmp/qa13`) on Linux with Node 26 and npm 11. The head had not moved when I finished.

## Verdict: **fail**

The code matches §5.3–5.5 and every CI check passes. But four of the five bowl category limits that the plan names are not pinned by any test. 7 of 21 mutations survive, because the property generator reads its limits from `BOWL_RULES`, the code under test. The PR body also describes a different commit: it lists `bowlKcal`, 191 tests, 47/47 lines and CI at `a0f379c`, and none of that is at this head.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit + coverage | `npm test` | exit 0. Domain: **170** tests in 4 files, lines **100 % (42/42)** |
| Build | `npm run build` | exit 0 |
| Lint after build (#12 B1) | `npm run lint` | exit 0 |
| Live, no build (`packages/domain/dist` deleted first) | `npx tsx --conditions=@poke-life/source -e "…quoteBowl(rice 1, salmon 2, edamame 1, shoyu 1)…; canTransition(…)"` | `kcal: 705`, `false`, `true`. **Pass** |
| Transition table vs §5.4 | I wrote down the 10 allowed (from, to, actor) triples from §5.4 before reading the code, then compared them with `ORDER_TRANSITIONS` and the test's `ALLOWED` | Same 10 triples. Only `OUT_FOR_DELIVERY → CANCELLED` needs a reason. Matches the design |
| Payment table vs §5.5 | Same method | Same 5 (status, event) rows and 4 pairs. FAILED, VOIDED and REFUNDED are terminal. Matches |
| Bowl rules vs §5.3 | Same method | `BOWL_RULES` = 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch, 30,000 ₫ fee. Matches |
| Scope | `git diff --name-only origin/main...HEAD` | `packages/domain/**` plus `package-lock.json`. The lockfile has a reason in `## Scope`. OK (`scripts/guards/plan-scope.mjs` is not in this repo, so I checked by hand) |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `2c18d2c6…` = `HEAD^{tree}`. The merge result is the tree I tested |
| Lockfile in sync | `npm install --package-lock-only && git status --short` | no change |
| Audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | no leaks. No `.env` tracked |

### One break per CI job (each in the clone, then reverted)

| Job | Break | Command | Exit | Caught |
|---|---|---|---|---|
| lint | unused `const unused = 1` in `bowl.ts` | `npm run lint` | 1 | yes |
| typecheck | `let kcal: string = 0` | `npm run typecheck` | 2 | yes |
| unit | expected `kcal: 706` | `npm test` | 1 | yes |
| unit (coverage gate) | added an untested `src/untested.ts` (5 lines) | `npm test` | 1: `ERROR: Coverage for lines (89.36%) does not meet global threshold (95%)` | yes |
| build | `from './bowl-missing.js'` in `index.ts` | `npm run build` | 2 | yes |

### Mutation run: 21 single changes, `npx vitest run --coverage` in `packages/domain`

| # | Mutation | Result |
|---|---|---|
| 1 | `BASE.max` 1 → 2 | **survived** |
| 2 | `TOPPING.max` 5 → 4 | **survived** |
| 3 | `TOPPING.max` 5 → 6 | **survived** |
| 4 | `TOPPING.min` 0 → 1 | killed |
| 5 | `SAUCE.max` 2 → 1 | **survived** |
| 6 | `SAUCE.max` 2 → 3 | **survived** |
| 7 | `CRUNCH.min` 0 → 1 | killed |
| 8 | `CRUNCH.max` 2 → 1 | **survived** |
| 9 | `CRUNCH.max` 2 → 3 | **survived** |
| 10 | `PROTEIN.max` 2 → 1 | killed |
| 11 | `PROTEIN.max` 2 → 3 | killed |
| 12 | `bowlFeeVnd` 30,000 → 25,000 | killed |
| 13 | `count > max` → `count >= max` | killed |
| 14 | `portions > maxPortions` → `>=` | killed |
| 15 | drop the `isAvailable` check | killed |
| 16 | drop the `OUT_FOR_DELIVERY → CANCELLED` row | killed |
| 17 | `PLACED → CANCELLED`: drop `owner` | killed |
| 18 | `reasonRequired: false` on the failed-delivery cancel | killed |
| 19 | `initialOrderStatus` condition flipped | killed |
| 20 | `SUCCEEDED + ORDER_CANCELLED` → `VOIDED` | killed |
| 21 | `FAILED + CARD_PAID` → `SUCCEEDED` | killed |

14 killed, **7 survived**. All 7 survivors are maximums of category limits that §5.3 and the plan name.

## Blockers

**B1. Four of the five category limits are not pinned by any test. The property test checks the code against itself.**

- `packages/domain/src/bowl.test.ts:116` sizes the catalog with `BOWL_RULES.categories[category].max`.
- `packages/domain/src/bowl.test.ts:123` picks `min`/`max` from `BOWL_RULES` too.
- So when a limit in `packages/domain/src/bowl.ts:40-44` changes, the generator changes with it, and the "valid selection has no violations" property still passes.
- The only example tests on the limits are the empty bowl (all minimums) and "three proteins" (`PROTEIN.max`). Nothing tries 2 bases, 6 toppings, 3 sauces or 3 crunch, and nothing checks that 5 toppings, 2 sauces or 2 crunch are accepted.
- Mutations 1–3, 5–6 and 8–9 above all exit 0. For example, with `BASE: { min: 1, max: 2 }` in place, `npx vitest run --coverage` passes 170/170 at 100 % lines.
- Today the code is correct. Without the mutation, `quoteBowl` on two bases returns `{"ok":false,"violations":[{"code":"TOO_MANY","category":"BASE","count":2,"max":1}]}`. But a regression in four limits the plan names would merge green, and the 100 % line coverage hides it.
- This is also the opposite of what the PR body says: "Category limits are tested against literals from §5.3 (max ok, max+1 `TOO_MANY`, min ok, min−1 `TOO_FEW`); the generator uses the same literals. QA's 5 surviving mutations are now killed."

Fix:
- Add a table test written from §5.3 as literals (`BASE 1/1, PROTEIN 1/2, TOPPING 0/5, SAUCE 1/2, CRUNCH 0/2`). For each category, assert that `max` passes, `max + 1` gives `TOO_MANY` with `max: <literal>`, `min` passes, and `min − 1` (where `min > 0`) gives `TOO_FEW`. The test catalog needs at least 6 toppings, 3 sauces, 3 crunch and 2 bases.
- Give the generator the same literal table, not `BOWL_RULES`.
- Re-run mutations 1–9. All of them must be killed.

**B2. The PR body and its evidence describe a commit that is not this head.**

At `980b31c`:
- `grep -rn bowlKcal packages apps docs` finds nothing. The body names `bowlKcal(catalog, items)` as a deliverable, says `quoteBowl` uses it, and gives the exact call that PR 6 will depend on for signature-bowl kcal (§5.3).
- `npm test` reports 170 domain tests and 42/42 lines. The body says 191 tests and 47/47.
- The CI run the body cites is for `a0f379c`. This branch has one commit, `980b31c`, on top of `main`.
- The body mentions "the QA fixes (tests only, plus `bowlKcal`)" and a QA follow-up comment. Those fixes, including the literal-limit tests from B1, are not on the branch.

So "green CI" and the logs in the body don't cover the commit that would merge. PR 6 would also be planned against an API that doesn't exist.

Fix: push the fix commit(s), and B1 should then be checked again on the new head. Or, if `bowlKcal` was dropped on purpose, correct the body (What changed, Verification, test count, CI link) and tell PR 6 how it should compute recipe kcal instead. Either way, the CI link must be for the head that will merge.

## Should fix

None beyond the Blockers.

## Notes

**N1.** The live scenario's `npx tsx` downloads `tsx` from the registry (`npm warn exec … tsx@4.23.15`), because it is not a dev dependency. That works, but the version isn't pinned and the step needs the network. Pinning `tsx` would need a lockfile change, so I leave that choice to the author.

**N2.** The order and payment tests are not circular. `ALLOWED` (`order-status.test.ts:11`) and `EXPECTED`/`ALLOWED_PAIRS` (`payment-status.test.ts:4,32`) are literals from the design, and mutations 16–21 were all killed. The property test's expected kcal and price are computed separately inside the test (`bowl.test.ts:142-150`), so the kcal/price property holds up. Only its *validity* half is circular, through the generator (B1).

## Not verified

- **CI on this head, earlier reviews and the author's replies.** This environment has no GitHub access, so I couldn't run `gh pr checks`, read the job logs or read the PR comments, including the "QA follow-up" the body mentions. I ran every CI command locally instead (table above).
- **Planted cases and archiving.** `evals/planted/add-case.mjs`, `scripts/qa/*` and `scripts/guards/plan-scope.mjs` are not in this repository, so I didn't add planted cases for the 5 caught breaks and didn't archive to `qa-logs`. The local logs are in `/tmp/qa13-logs/`: `mutations.log`, `test.log`, `break-cov.log`, `live-nobuild.log` and others.
- **The coverage-gate break in the body** ("85.71 %"). I did my own break, which gave 89.36 % and exit 1. I didn't reproduce the author's exact file.
