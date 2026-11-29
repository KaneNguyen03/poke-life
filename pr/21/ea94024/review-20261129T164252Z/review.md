# Review 6103803149 on #21

- Reviewed commit: `ea94024c1f53c3d1ae9f03d6022be67a7720f7ea`
- Submitted: 2026-11-29T16:42:52Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/21#pullrequestreview-6103803149

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `ea94024` (the head did not move during the review).

## Summary

The register is complete: it lists the 31 defects of inventory §5 (S1–S8, D1–D7, C1–C9, M1–M7), with no id missing and none invented. The script, its self-test and the red case from the description all work as stated. CI at `ea94024` is green.

The PR is not ready to merge, for three reasons:

- At least three of the nine `done` entries cite evidence that **still passes when the defect is put back**: D5, M4 and M1.
- The script counts a skipped, emptied or commented-out test as one that exists.
- A `fix(...)` PR that renames a cited test cannot get green CI under the current guards.

## Verification repeated (fresh clone of `ea94024`, Node 26.13.1)

```
$ node scripts/guards/defect-register.mjs        -> 31 entries (9 done, 19 pending, 3 cut), 0 problems   exit 0
$ node scripts/guards/defect-register.test.mjs   -> 8/8 passed                                              exit 0
# rename "exits non-zero and names JWT_SECRET when it is unset" in config.test.ts
  -> S5: done, but "exits non-zero and names JWT_SECRET when it is unset" is not in apps/api/src/modules/config/config.test.ts   exit 1
# restored -> 0 problems
```

## Blockers

**B1. D5's cited test passes with the order state machine removed.** `docs/quality/v1-defects.json:29` cites `packages/domain/src/order-status.test.ts` "covers 108 cases, 10 of them allowed" (line 36). That test only checks the size of the test's own `cases` fixture and never calls `canTransition`. I made `canTransition` return `true` for every pair (`return from !== to || actor !== null;`), which is v1's "any status to any status":
```
npx vitest run src/order-status.test.ts -t "covers 108 cases"  -> 1 passed
npx vitest run src/order-status.test.ts                        -> 98 failed | 13 passed
```
The `it.each` rows at line 41 do catch it, but the register does not cite them. Their titles are templates (`$from → $to by $actor`), so the script's substring match cannot point at them. Today, someone could delete the `it.each` block and the register would stay green.

**B2. M4's and M1's cited tests stay green with the defect back.**
- **M4** (`json:68`) cites `config.test.ts` "names every missing variable", which tests `parseEnv({})`. M4 in the inventory has three parts: `JwtModule` configured with a secret it does not sign with, an unused guard and strategy, and a hardcoded CORS allowlist. I added `app.enableCors({ origin: ['http://localhost:5173', 'https://poke-life.vercel.app'] })` and an unvalidated `process.env.AT_SECRET` read to `app.setup.ts`, then ran `npx vitest run src/modules/config`: **4 passed**. Part of M4 is about auth signing, which does not exist until plan PR 4b, so the entry cannot honestly be `done` yet.
- **M1** (`json:59`) cites one meaningful domain test, `payment-status.test.ts` "leaves FAILED, VOIDED and REFUNDED terminal". I added a spec that cannot load and only asserts `should be defined` (`import ... from 'src/database/database.service'`; `expect(...).toBeDefined()`). Results: the cited test passed (1 passed), and `defect-register` reported 0 problems. The workspace `vitest run` did fail (1 failed file), so the "cannot load" half is caught by the `unit` job, not by the register. The "only asserts should be defined" half is caught by nothing. M1 is a property of the whole test suite, and one test title cannot prove it. Either keep M1 `pending` with a real check (for example coverage thresholds, or a guard against `toBeDefined`-only files), or say plainly that its proof is the `unit` job and the coverage gate.

For contrast, the defect-back runs for the other cited tests:
- **S5**: a `default()` on `JWT_SECRET` in the schema → 2 failed; a `process.env.JWT_SECRET ||= ...` fallback in `main.ts` → the cited boot test failed.
- **C1**: `kcal += kcalPerPortion` (portions ignored) in `bowl.ts` → the cited property test failed, with 3 failed in all.

**B3. A `fix(...)` PR that renames a cited test can never go green.** `docs/quality/v1-defects.json` is a harness file (`scripts/guards/harness-change.mjs:22`), and the fix route refuses any harness file (`plan-scope.mjs:183`). If the PR does not update the entry, `defect-register` fails. If it does update the entry, `plan-scope` fails:
```
checkScope({ title: 'fix(api): clearer boot error test name',
  files: ['apps/api/src/modules/config/config.test.ts','docs/quality/v1-defects.json','docs/quality/v1-defects.md'], body: <Scope naming all three> })
-> false  HARNESS FILE: docs/quality/v1-defects.json (harness changes go in their own PR)
```
Splitting the change into two PRs does not work either: whichever lands first fails `defect-register`. The only ways through are a plan PR or an `exempt` entry. This is the routing-around the register was meant to prevent. Possible fixes:
- take `docs/quality/v1-defects.{json,md}` out of the fix route's harness ban; or
- let the fix route edit only the `test` field of an existing `done` entry.

## Should fix

**S1. "The test exists" means only "the title string appears in the file".** Using C1's test in `bowl.test.ts`:

| Change | Register |
| --- | --- |
| rename the test | **fails** |
| delete the file | **fails** |
| move the test to `bowl-props.test.ts` | **fails** (correct, though the entry then has to be updated) |
| `it.skip(...)` | passes (vitest: 33 passed) |
| empty the body (`() => {}`) | passes (vitest: 33 passed) |
| `it.todo(...)` | passes |
| delete the test, keep its title in a comment | passes |

Kane asked that CI fail when a `done` entry points to a test that does not exist. A skipped or empty test does not exist in any useful sense. A cheap fix is to read vitest's JSON reporter output from the `unit` job (the logs are already kept since #18) and require each cited title to have status `passed`.

**S2. The "mark it done" notice can never fire.** No `pending` entry has a `test` field (`node -e '...filter(d=>d.status==="pending"&&d.test).length'` → `0`), and the notice at `defect-register.mjs:88-91` only reads `d.test`. On a local merge of `ea94024` with `main` (`a9e920c`, which includes #19), the script still says `0 problems` and prints no notice. Yet these pending entries now have their plan's test on `main`:
- **S4** → `apps/api/src/modules/http/http-foundation.test.ts` "rejects an unknown body key with 400 VALIDATION_FAILED at its path" (line 64);
- **M3** → same file, "fails the boot on a route without a policy, and names it" (line 195).

C3 is only partly covered ("never returns the message of an unexpected error", line 105). The swallowed errors were in v1's product services, which v2 does not have yet. S3 is **not** closable by 4a: the matrix (`apps/api/test/authz/authz-matrix.int.test.ts`) runs over fixture routes only, and the routes behind v1's 17 endpoints arrive in plan PRs 4b, 7 and 8.

**S3. Several pending entries name a test that the plan's verification sections do not ask for, or name the wrong PR.** `docs/v2-plan.md` assigns a defect id explicitly only twice: S2 → 4b (line 176) and D1 → 7 (line 241). Both match. For the rest:
- **S3 → 4a** (`json:6`): PR 4a ships the harness against a fixture controller ("No product routes yet", plan line 152). The evidence for "0 of 17 endpoints" (design line 479) is the matrix over real routes, so the closing PR is the last of 4b/7/8, not 4a.
- **S7 → 4b** (`json:16`): "Register validates email and password …; a bad sign-in gets 401". This is not in PR 4b's verification (lines 172-178).
- **D3 → 4b** (`json:26`): not in 4b's verification. v2 has no `Customers` table (design §2, "Also removed"), so this could be a schema proof from PR 3 instead.
- **C4 → 6** (`json:52`): "An empty list returns 200 []". This is not in PR 6's verification (lines 219-223).
- **C7 → 6** (`json:55`): the second half, "each route resolves to its own handler", is not in the plan.
- **D4 → 7** (`json:27`): "with an OrderEvent row" is not in PR 7's verification.
- **M2 → 7** (`json:65`): "reviewed for size" is a review step, not a test.

These entries should either quote a verification bullet that exists, or say that the PR has to add the test.

**S4. C5 and C6 are `cut`, but neither cites a decision in `docs/decisions.md`.** Both cite "Design §2: custom bowls are order lines, not Food rows" (`json:53-54`). Design §2 (lines 21-37) does not say that: its "Cut (decided by Kane)" table lists combos, reviews and Google sign-in. Custom bowls as order lines are in §5.3. D2 correctly cites decision 4. The script accepts any non-empty `decision` string. Possible fixes:
- give C5 and C6 a status such as `gone-by-design`, with a §5.3 citation (or a `git grep` proof that no custom-dish lookup exists); or
- point them at decision 7 ("The v2 design is approved") with the right section.

**S5. The self-test misses 8 of 11 mutations of `defect-register.mjs`.** Each mutation was applied on its own, then I ran the self-test:

| Mutation | Self-test |
| --- | --- |
| allow duplicate ids (`!== 1` → `< 1`, line 56) | **missed** |
| drop the "unknown status" problem | **missed** |
| proof stops requiring the `only` files to exist | **missed** |
| swallow every `git grep` error, not just exit 1 (line 43) | **missed** |
| renderer stops escaping `\|` | **missed** (the stale check catches it until `--write`) |
| renderer drops the status value | **missed** (same) |
| remove the stale-`.md` check | **missed** |
| stop checking the plan PR of `done` entries | **missed** |
| drop the cut-without-decision problem | caught |
| test-name check always true | caught |
| inventory section ends after Security | caught |

Nothing tests `render()` or the stale check, because both live in the `isMain` block.

**S6. S8's string proof holds while the defect exists.** `json:18` requires the string `npm audit --omit=dev --audit-level=high` to appear in `ci.yml`. I replaced the step with `# was: npm audit --omit=dev --audit-level=high` plus `- run: "true"`: 0 problems. I appended `|| true` to the step: 0 problems.

**S7. Plan PRs need a `## Scope` line to move an entry.** `plan-scope.json` has `"always": []` (line 3), and nothing reads it. For PR 6 changing `catalog/**` and `docs/quality/v1-defects.{json,md}` with no Scope, the run fails:
```
NOT EXPLAINED: docs/quality/v1-defects.json
NOT EXPLAINED: docs/quality/v1-defects.md
```
It passes with ``## Scope`` naming `` `docs/quality` `` (one line), or both files in full. Every closing PR will also be labelled `harness`. Either add `docs/quality/**` to the plan route's allowed paths, or have the build skill (PR 7) give builders the exact line to write: `` `docs/quality`: <ids> move to done ``.

## Notes

- **D7, M5 and M6 (text proofs).**
  - **D7** can be satisfied while the defect exists: `import { PrismaClient as Client } from '@prisma/client'; export class DatabaseService extends Client {}` in `apps/api/src/database/` → 0 problems.
  - **M5** misses `"lint": "npm run lint:fix"` and spacing variants.
  - **M6** misses a second store under another package name.
  - A typo in `proof.paths` makes a proof pass vacuously. With M6 paths set to `["pakages","aps"]`, `check()` reports `[]` because `git grep` exits 1 ("no match") on unknown paths.

  These are acceptable as tripwires, but the table presents them as proof.
- **C3's expected test** is "bad input returns problem+json". v1's C3 is a thrown error turned into an empty 200 inside services. The closer analogue is "never returns the message of an unexpected error" plus a not-found test in the first product PR.
- **Rendered table.** `docs/quality/v1-defects.md` matches the data. Appending a line makes the stale check fail (`out of date`, exit 1). `doc-links` and `prettier --check` pass. For a visitor:
  - the "Plan PR" column shows plan numbers such as `3`, `4a` and `17`, which read like GitHub PR numbers (GitHub #17 is the guards PR). Name it "Plan section", or link the merged GitHub PR on `done` rows;
  - cited tests are bare paths. Links would help.
- **The JSON `title` field is never rendered.** The renderer uses the inventory's title (`titles[d.id] ?? d.title`), so the two can drift unnoticed. This is harmless.
- **Workflow.** It runs on `pull_request` and on push to `main`, with no path filter. That is right, because a rename anywhere matters. Permissions are `contents: read`. There is no `concurrency` block. `actions/checkout@v5` and `actions/setup-node@v5` are pinned by tag, not SHA, which is consistent with `ci.yml`. The job took 7 s on run 46279948782. It should become required once B1–B3 are fixed. Making it required now would enforce the B3 deadlock.

## What I could not verify

- I ran no database-backed tests. None of the cited tests needs a database.
- I did not run the full CI suite on the local merge with `main`, only the register script and its self-test (0 problems, 8/8).
- I did not check S6 or M7 against a browser, because their PRs have not landed.

Verdict: fail

