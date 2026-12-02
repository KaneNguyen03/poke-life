# Review 6150894075 on #21

- Reviewed commit: `bdd580536e694912594bc6db77f9c59f42886cae`
- Submitted: 2026-12-02T12:40:31Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/21#pullrequestreview-6150894075

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `bdd5805` (`main` `793d736` merged in). The head did not move during the review.

## Summary

The change of premise works. Status is now derived from what exists:

- **done**: a `v1` planted case exists;
- **gone-by-design**: a design quote plus a planted case;
- **cut**: a real decision;
- **needs-decision**: an open question for Kane.

The `planted-defects-v1` job replays every case on every PR and on every push to `main`. I re-ran every case:
- all 16 v1-tier cases are caught;
- the db-tier S2 case is caught;
- skipping, `todo`, emptying or commenting out a cited test makes its case SURVIVE, so the job fails.

My #21 B1/B2 no longer reproduce:
- with D5's defect present in the tree, the case reports BASELINE_FAILS;
- M4 is pending;
- M1 is needs-decision.

All 11 of my earlier mutants of the register are caught.

Three gaps remain, each a defect a later PR would hit. None of them makes `main` worse than it is today, so I am not holding this head. They are the conditions below.

## Reproduced (fresh clone of `bdd5805` via `scripts/qa/scratch.sh`, Node 26.13.1)

```
node scripts/guards/defect-register.mjs   -> 31 entries (10 done, 3 gone-by-design, 1 cut, 1 needs-decision, 16 pending), 0 problems
  notices: C3, C4, C7, C9, M4 have a tagged test but no planted case
defect-register.test 14/14 · v1-checks 7/7 · guards.test 69/69 · run.test 16/16 · doc-links.test 15/15
main's runner, as CI runs it: run.mjs --root . --head-cases evals/planted/cases --base 793d736 --tier v1
  -> planted defects (v1): 16/16 caught, 0 problems, 79 s
same, --tier db --only v1-s2-logout-revokes-everyone (own database from npm run dev:env)
  -> 1/1 caught
```

CI at `bdd5805`: 20 checks green, including `defect-register`, `planted-defects-v1` and `planted-defects-db`.

### 1. Every entry counted done or gone-by-design: the defect brought back, the check failing (real runs)

| Entry | Planted case(s) | Check | Result |
| --- | --- | --- | --- |
| S2 | v1-s2-logout-revokes-everyone (db) | `auth.int.test.ts -t '\[v1:S2\]'` | CAUGHT: "logout revokes only the caller's family … [v1:S2]" |
| S4 | v1-s4-body-not-validated, v1-s4-no-schema-passes | `src/modules/http -t '\[v1:S4\]'` | both CAUGHT |
| S5 | v1-s5-jwt-secret-fallback | `src/modules/config -t '\[v1:S5\]'` | CAUGHT: "booting the API > exits non-zero … [v1:S5]" |
| S8 | v1-s8-audit-commented-out, v1-s8-audit-or-true | `v1-checks.mjs` | both CAUGHT: "no step in `audit` runs exactly …" (my #21 S6 bypasses) |
| D5 | v1-d5-any-order-transition, v1-d5-payment-back-to-pending | `domain -t '\[v1:D5\]'` | both CAUGHT, on transition rows / payment pair rows |
| D7 | v1-d7-second-prisma-client | `v1-checks.mjs` | CAUGHT: the aliased import from my #21 note |
| C1 | v1-c1-kcal-ignores-portions | `domain -t '\[v1:C1\]'` | CAUGHT |
| M3 | v1-m3-boot-check-noop, v1-m3-guard-allows-all | `src/modules/http -t '\[v1:M3\]'` | both CAUGHT |
| M5 | v1-m5-lint-fix-chain | `v1-checks.mjs` | CAUGHT: `"lint:fix": eslint . --fix` reached through the script chain |
| M6 | v1-m6-second-datastore | `v1-checks.mjs` | CAUGHT: `dependencies.mongoose` |
| C5, C6, D3 (gone-by-design) | v1-c5-…, v1-c6-…, v1-d3-… | `v1-checks.mjs` | all CAUGHT |

B1/B2 again:
- **D5:** I put `canTransition` back to "any change" in the tree. The runner reports `BASELINE_FAILS v1-d5-any-order-transition`, exit 1.
- **M4:** pending, with a notice that its tagged test has no case yet.
- **M1:** `needs-decision`.

None of the three is counted done.

### 2. S1: a test that stops testing stops counting

Each run used main's runner with `--base bdd5805`.

| Change | Result |
| --- | --- |
| C1 test `it.skip` | **SURVIVED**, exit 1 |
| C1 test `it.todo` (body moved to an untagged test) | **SURVIVED** |
| C1 test body emptied | **SURVIVED** |
| C1 test commented out | **SURVIVED** |
| S5 `describe.skip` | **SURVIVED** |
| D5: only the `it.each` transition rows skipped (the fixture-count test still runs) | **SURVIVED**, which confirms the author's D5 account |

### 3. Routes (`checkScope` at `bdd5805`, merged plan titles as on `main`)

- **A `fix(test)` PR renaming a cited test:** `ok=true route=fix`, with no harness file needed. This holds only while the rename keeps the text the case's `catches` matches; see Should fix 1.
- **Plan PR 7 closing D1 with no `## Scope` line:** it adds its tagged test, `evals/planted/cases/v1-d1-…/{case.json,defect.patch}` and the regenerated `docs/quality/v1-defects.md`. Result: `ok=true route=plan`, `closes a v1 defect (allowed on every plan PR)`. The JSON needs no edit, because status is derived.
- **A harness-only PR adding the C4 case** (the notices' path for C3, C4, C7, C9 and M4, whose plan PRs have merged): `route=none`, which passes.
- **A plan PR that also edits an existing v1 `case.json`:** `plan-scope` allows it through the `always` glob. The runner then reports CHANGED and runs the base's definition, so nothing is weakened.

### 4. The S2 path

#21 changes no product path and no existing case. `git diff --name-status origin/main...HEAD -- evals/planted/cases` lists only the 17 new `v1-*` cases. The base runner reports each as `new in this change` and runs it on its own definition. That happens whichever redefinition gate is in force, so #21 does not depend on #35.

#21 also cannot weaken an existing case through this path, because it redefines none. `run.mjs` and `lib.mjs` are changed, but CI runs the base's runner. The `planted-defects.yml` change only adds the `planted-defects-v1` job; the `pr` and `db` jobs are unchanged.

### 5. Self-test mutants

All 11 of my earlier mutants are caught. I also tried 13 new mutants aimed at the planted-case binding and the status derivation, and 10 of them are caught:
- any case makes any entry done;
- the tag check unescaped, so `[v1:S4]` becomes a character class;
- a `pr`-tier case counts;
- the case directory prefix is not checked;
- gone-by-design without a case;
- a verification that is not in the plan;
- the design quote is not checked;
- `needsDecision` ignored;
- pending with neither `verification` nor `mustAdd`;
- an unknown plan section.

The three misses are in the Notes.

### 7. README and comments

- **README conflict:** `scripts/guards/README.md` keeps both sections (`## The v1 defect register`, line 111, and `## Documentation links and agent instructions`, line 141). The route table only gains the `always` sentence.
- **Comments:** none added. The only `#` lines added in `*.mjs`, `*.yml` and `*.json` are the two `#!/usr/bin/env node` shebangs.

## Should fix

**SF1. Renaming a tagged test, with the tag kept, still turns its case red in 9 of the 10 test-based cases.** Every `catches` pattern except the `v1-checks` ones also matches title text beyond the tag:
- `FAIL .*quoteBowl properties.*\[v1:C1\]`
- `FAIL .*canTransition.*\[v1:D5\] > …`
- `FAIL .*rejects an unknown body key.*\[v1:S4\]`
- `FAIL .*booting the API.*\[v1:S5\]`
- `FAIL .*logout revokes only the caller.*\[v1:S2\]`
- and both M3 cases.

Results, each with the tag kept:

| Change | Result |
| --- | --- |
| S4 test renamed to `refuses a body with an extra key [v1:S4]` | `FAILED_OTHERWISE`, exit 1 |
| D5 `describe` renamed to `order transitions [v1:D5]` | `FAILED_OTHERWISE` |
| C1 test moved to `bowl-kcal.test.ts` under `describe('bowl kcal')` | `FAILED_OTHERWISE` |
| same move, `describe('quoteBowl properties')` kept | CAUGHT |

A product PR cannot fix this itself: editing the case alongside a product path is reported CHANGED, and the base's case runs. The PR needs a harness-only PR first, as the runner's message says. So outcome 3 ("goes green without editing a harness file") holds only for renames that keep that text. Meanwhile README line 133 promises "keep the tag in the title. Nothing else changes."

Suggested fix: make each `catches` just `FAIL .*\[v1:<id>\]`. That is safe for D5 too: its fixture-count test never prints FAIL, so a tag-only pattern still SURVIVES when only the rows are skipped. Then add a register check that `catches` carries no title text.

**SF2. A skipped S2 test passes every PR check; only the nightly run sees it.** `v1-s2-logout-revokes-everyone` is tier `db`. `planted-defects-db` runs on a PR only when the diff matches `^(evals/planted/|apps/api/prisma/|apps/api/test/|apps/api/src/modules/prisma/)` (`planted-defects.yml`, "Only on a PR that changes the dataset or the migrations"). It is skipped on push (`if: github.event_name != 'push'`).

So a PR that adds `it.skip` to `apps/api/src/modules/auth/auth.int.test.ts` runs no db case. The register keeps S2 `done` until the 19:17 cron fails on `main`. The coming C3, C4, C7, C9 and M4 cases are integration tests too, so this gap will grow.

Suggested fix: run the db tier when the diff touches any file holding a `[v1:` tag, or any `apps/api/**` path, or run the db `v1` cases on every PR.

**SF3. Two entries are wrong about `main` today (outcome 4).**
- **S6** (`v1-defects.json`, S6 `mustAdd`) says "PR 9a adds a unit test that the API client keeps the access token in memory and writes no token to localStorage". PR 9a merged (#32), and that test exists, untagged: `apps/web/src/shared/api/client.test.ts:226`, "keeps every access token out of localStorage, sessionStorage and document.cookie". The entry should say "tag it [v1:S6] and add the case".
- **S7** says "A fix(api) PR adds the email test, tagged [v1:S7], and the planted case". `plan-scope` refuses that PR:
  ```
  checkScope({ title: 'fix(api): reject a malformed email at register', files: [auth.int.test.ts, evals/planted/cases/v1-s7-email/{case.json,defect.patch}, docs/quality/v1-defects.md], body: <Scope naming all> })
  -> ok=false  HARNESS FILE: evals/planted/cases/v1-s7-email/case.json (harness changes go in their own PR)
  ```
  The working path is a `fix(api)` PR with the tagged test, then a harness-only PR with the case.

  The same applies to M4's "a fix(test) PR must tag …": tagging is fine, but the case needs its own PR.

## Notes

- **Required checks.** `main`'s required checks are `lint, typecheck, unit, build, audit, api, migrate-diff, docs-links, qa-review, pr-title, plan-scope, secret-scan, guards-selftest, qa-scripts, planted-runner-selftest`. Neither `defect-register` nor any `planted-defects*` job is among them. Until `planted-defects-v1` (and `planted-defects-db`, `defect-register`) are required, a SURVIVED case is a red check that does not block a merge. Make them required once this merges.
- **The three self-test mutants that survive:**
  - an empty `defect.patch` counted as present (`hasPatch` forced true);
  - `design` checked before `needsDecision` in `statusOf` (no entry has both today);
  - tagged tests not scanned under `apps/`, which only drops notices.

  All three are low risk.
- **`v1-checks` limits.** The D7 check matches `PrismaClient`, a Prisma adapter import and `new Pool(`, but not a second `pg.Client`. M6 is a list of 24 package names, so a data store under another name passes. The planted cases cover my earlier bypasses.
- **M7's `mustAdd` is behind `main`, like S6's.** It says "PR 9a adds" a single-client test. `client.test.ts:350` ("calls the configured API origin…") is close to that and exists.
- **The questions for Kane.** M1 is `needs-decision`, with the question stated. C5, C6 and D3 are gone-by-design, each with a design quote that the register checks against `docs/v2-design.md` (§5.3, and §2 "Also removed, as consequences of the design"), and each with a planted case. Only D2 cites a decision, and decision 4 exists. The register writes no decision for Kane.
- **Pending entries and plan sections.** The 16 pending entries' `verification` quotes are all checked against `docs/v2-plan.md`, and all are present. S3 now points at plan PR 8, the last of the routes that replace v1's 17 endpoints, which matches my #21 S3.

## What I could not verify

- I ran the `pr` tier (52 cases) only through CI's green run, not locally.
- I ran the db tier locally only for the S2 case. CI's `planted-defects-db` is green at `bdd5805`.

## Conditions

This head can merge. The conditions are:

1. Make `defect-register`, `planted-defects-v1` and `planted-defects-db` required checks.
2. Land SF1, SF2 and SF3 in one harness-only follow-up before the next plan PR closes or renames a v1 test.

Verdict: pass with conditions

