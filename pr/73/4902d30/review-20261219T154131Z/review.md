# Review 6424616616 on #73

- Reviewed commit: `4902d30daef08e420116b10ecdd9261a331a8218`
- Submitted: 2026-12-19T15:41:31Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/73#pullrequestreview-6424616616

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 4902d30daef08e420116b10ecdd9261a331a8218, run in a fresh scratch clone of that head on the shared build host.

**Pass with conditions.** What #73 says is true of the files it cites. I wrote a real `stats` case by following section 16. The check of #72 accepts it, the scope guard accepts it under 16's title, and the runner reports it CAUGHT. The scope it opens is exactly each folder's two case files, plus `module-boundaries.js` for 21b. Section 15's sentence matches the design and the product. One thing should change before plan PR 16 starts, in a harness PR, because #73 may not touch those paths (S1). Two files outside the plan still tell a builder that a planted case comes from a harness PR, and following that route is refused.

Logs: [qa-logs `pr/73/4902d30/review-20261219T153921Z`](https://github.com/KaneNguyen03/poke-life/tree/bdff6ca213e9f2bae2bc1e73ff72d35d9d5ebd9c/pr/73/4902d30/review-20261219T153921Z), with paths redacted. Its `README.md` indexes the files; the numbers in brackets below name them. The head did not move during the review. Its merge with `main` (`f045848`) is the head's own tree (19).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 (01) |
| Doc links, module table | `doc-links.mjs`, `module-table.mjs` | 38 files, 224 links, exit 0; table matches (15 rows), exit 0 (02, 03) |
| Title, scope, harness list for #73 | `pr-title.mjs`, `plan-scope.mjs` with this body, `harness-change.mjs` | ok; `Route: none needed (no product path changed).`; `docs/process/plan-scope.json`; all exit 0 (04-06) |
| CI on 4902d30 | check runs of the commit | 22 of 22 `success`: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. `CodeRabbit`: skipped (07) |
| Install | `npm ci` | exit 0, lockfile only (08) |
| Secrets, comments, merge | `gitleaks git . --log-opts=origin/main..4902d30`; added lines with `//`, `/*` or `#`; `git merge-tree` | no leaks; none; same tree (19) |
| Builder's unavailable state | `vitest run BowlBuilderPage.test.tsx -t unavailable` | 2 passed (20) |

**The scope guard as the plan PRs would meet it** (10). These are local branches from 4902d30 that were never pushed (09). Each run uses a body with no `## Scope`, the guards of 4902d30 extracted as CI does (`extract-base.sh`) and, for the controls, `main`'s.

| Run | Title | Change | Result |
| --- | --- | --- | --- |
| R1 | 16 | `stats/stats.module.ts` + `p72-lint-module-edge-stats/{case.json,defect.patch}` | `3 changed, 0 outside the section.`, exit 0 |
| R2 | 16 | R1 + `p72-lint-module-edge-chat/case.json` | `NOT EXPLAINED` the chat case, exit 1 |
| R3 | 16 | R1, judged by `main`'s `plan-scope.json` | `NOT EXPLAINED` the stats `case.json`, exit 1 |
| R4 | 16 | R1 + a third file in the stats case folder | `NOT EXPLAINED`, exit 1 |
| R5 | 16 | R1 + `p72-lint-module-edge-statsx/case.json` | `NOT EXPLAINED`, exit 1 |
| R6 | 16 | R1 + `evals/planted/run.test.mjs` | `NOT EXPLAINED`, exit 1 |
| R7 | 16 | R1 + p65's `defect.patch` | accepted as re-anchored, exit 0. This route existed before #73 (`PLANTED_APPLICATION`) |
| R8 | 16 | R1 + `docs/architecture.md` | `NOT EXPLAINED`, exit 1 (N2) |
| R9 | 21b | `ops/` file + an `ops` row in `module-boundaries.js` + the ops case | `4 changed, 0 outside the section.`, exit 0 |
| R10 | 21b | R9 + `packages/config/eslint/index.js` | `NOT EXPLAINED`, exit 1 |
| R11 | 21b | R9, judged by `main`'s JSON | `NOT EXPLAINED` the ops `case.json` and `module-boundaries.js`, exit 1 |
| R12, R13 | 17 | chat folder and case; then + the stats case | exit 0; then `NOT EXPLAINED` the stats case, exit 1 |
| R14 | 15 | a 15 path + the stats case | `NOT EXPLAINED`, exit 1 |

**Break the check.** The changed check is the data in `plan-scope.json`. The controls R3 and R11 refuse with `main`'s data what the head's data accepts (R1, R9). The other refusals show that no section accepts another folder's case, another case folder, a runner file or the rest of `packages/config`.

## Item 2: section 16 followed to a real case

On a scratch branch from 4902d30, I committed `apps/api/src/modules/stats/stats.module.ts` (`@Module({ imports: [DemoModule] })`). The planted self-test then fails: `apps/api/src/modules/stats: no planted lint case`, 28/29, exit 1 (11).

Then I made the defect `import '../orders/orders.module.js';` in that file (`case/`). I recorded it as the section says: id `p72-lint-module-edge-stats`, `"pr": 72`, the #72 S1 link, job `lint`, command `npm run lint`, and `catches` `error\s+Module "stats" may not import module "orders" \(design §6\.6\)\s+poke/module-boundaries`.

- `add-case.mjs` accepts the id: it passes `/^p\d+-[a-z0-9-]+$/` (`evals/planted/add-case.mjs:33`) and writes both files. Its own run then stopped at `git stash create` 3 times of 3 (12, 12b, 12c; N1).
- I wrote the same two files by hand, with the same diff command and the same `case.json` shape. `node evals/planted/run.mjs --only p72-lint-module-edge-stats` printed `baseline pass`, then `CAUGHT … 3:8 error Module "stats" may not import module "orders" (design §6.6) poke/module-boundaries`, exit 0 (14).
- With the case committed, the planted self-test passes with `ok #65 S1, #72 S1: every module folder …`, 29/29, exit 0. The scope guard under 16's title gives `3 changed, 0 outside the section.`, exit 0. Prettier passes, the defect register has 0 problems, and `harness-change` lists the two case files (15).
- Run as `planted-defects` runs it (4902d30's runner, `--root . --head-cases evals/planted/cases --base 4902d30`): `note: p72-lint-module-edge-stats: new in this change`, then `CAUGHT`, exit 0 (16).

**Are 16, 17, 19 and 21b all the sections that add a folder?** Yes. Of the open sections (15 to 22), only these four list a path under `apps/api/src/modules/` in `plan-scope.json`, and no open section has a wider API glob. `logger` has a lint row and no folder (`docs/architecture.md:91`), but no section creates it.

**21b.** I linted an `ops` file that imports `orders`. Without a row, ESLint prints only `Module "ops" has no row in packages/config/eslint/module-boundaries.js`. With `ops: []` added, it prints `2:8 error Module "ops" may not import module "orders" (design §6.6)` (17). The author's claim holds (and `docs/architecture.md:281` says the same). Adding the row is the smallest change, because the folder's line cannot exist without one. `module-boundaries.js` is a harness file (`packages/config/**` in `HARNESS`). That changes nothing for 21b: the plan route accepts it (R9), and 21b is already labelled `harness` by `.github/workflows/uptime.yml`.

## The id, the scope, section 15

- **The id.** `p72-…` passes `add-case.mjs`. Nothing reads the number: `run.mjs:201` copies `source.pr` into result rows, and no script reads that field back. The four ids differ by folder, and `add-case.mjs:48` never overwrites a case, so sharing a prefix breaks nothing. The number names the review that requires the case, not the PR that adds it (N3).
- **The scope.** Each section gains two exact paths, not a glob, so 16 accepts only `stats`'s case (R1-R5, R13, R14). The `defect.patch` entries add nothing, because any case's `defect.patch` already passes every plan route (R7). They are harmless and mirror the plan.
- **Section 15** (`docs/v2-plan.md:545`) is true as written, and the 409 is kept:
  - Design §7.4.6 (`docs/v2-design.md:488`): an unavailable ingredient card keeps the word "Unavailable", and "Add" stays but is disabled.
  - The customer ingredient list filters archived rows only (`catalog.service.ts:18`, `ACTIVE = { archivedAt: null }`), so edamame is still served.
  - The builder renders "Unavailable" with a disabled Add (`BowlBuilderPage.tsx:106`, `:116`), pinned by "keeps an unavailable ingredient listed and marked, and it cannot be added" (20).
  - The 409 is `INGREDIENT_UNAVAILABLE` (`order-pricing.ts:45`, `orders.custom-bowl.int.test.ts:101`).
  - #71 has not merged. Its review ran this live (step 3, N1).

## Hygiene

- Two files, both the PR's subject. The PR is labelled `harness` because of `plan-scope.json`.
- The body is 39 lines, with the fixed headings in order. Its figures match my runs (90/90; 38 files and 224 links; `3 changed, 0 outside the section.`; 22 checks).
- No private detail, no secret, no code comment.
- CodeRabbit has not reviewed this head. Its comment says the review limit was reached; the author asked again at 15:16 UTC, and there is no review or inline comment as of 15:40 UTC (07: `skipped`). There is no CodeRabbit finding to class.

## Should fix

**S1. Two instructions a builder of 16 meets still say a planted case comes from a harness PR, and that route is refused.**

- `scripts/guards/README.md:174-176` ("Who adds what"): "a planted case comes from a harness PR, which changes no product path … The one exception is the next bullet" (v1 cases). Since #73, plan PRs 16, 17, 19 and 21b add their folder's case on the plan route.
- `evals/planted/add-case.mjs:84` prints `saved <id>; commit evals/planted/cases/<id>/ in a harness PR` at the moment a builder saves the case.

Followed, both are refused. I put the `stats` case alone in a harness PR, as `add-case.mjs` records it. The scope guard gives `Route: none needed`, but `planted-defects` gives `STALE p72-lint-module-edge-stats: … apps/api/src/modules/stats/stats.module.ts: does not exist in index`, exit 1 (18). PR 16 without its case fails `planted-runner-selftest` (11). So each PR waits for the other.

The PR body names the README as stale, but not `add-case.mjs`, and `evals/planted/README.md:112-114` still says to name the case under `## Scope` (that still passes). #73 may not touch these paths.

Fix: before plan PR 16, a harness PR that:

- rewrites "Who adds what" to say that a plan PR whose section lists a planted case adds it on the plan route;
- changes `add-case.mjs:84` to "commit … in the PR that needs it";
- drops "names it under `## Scope`".

N1 fits in the same PR.

## Notes

**N1. `add-case.mjs` reports a CAUGHT case as "not caught" on this host.** `add-case.mjs` runs the runner right after its own `git apply -R` (`add-case.mjs:70-75`). The runner's first git call is `git stash create` (`evals/planted/lib.mjs:296`). With git 2.43.0 here, right after `apply -R`, that call can exit 1 with no message. The index still holds the patched file's old stat, so `git stash create` takes the restored file for a change and then finds no diff.

All 3 `add-case.mjs` runs ended with `Error: Command failed: git stash create` and then `p72-lint-module-edge-stats was not caught as described; … no case was saved` (12, 12b, 12c). By hand, the first trial exited 1 right after `apply -R` and exited 0 after `git update-index -q --refresh` (13). The same files then ran CAUGHT (14).

This predates #73 and is outside its paths. A builder of 16 who uses the tool will be told the case is wrong. Fix: `git update-index -q --refresh` before `stash create` in `makeRun`, or after `apply -R` in `add-case.mjs`, with a self-test.

**N2. The four sections leave out `docs/architecture.md`, which each of their PRs must change.**

- `module-table` (job `docs-links`) fails as soon as the folder exists. For `stats` it says ``FAIL `stats`: docs/architecture.md says | … | no | …, the lint rule says | … | yes | …`` (15). For 21b's new row it says ``FAIL `ops`: in the lint rule, missing from docs/architecture.md`` (17).
- `docs/architecture.md` is outside each section, so the scope guard refuses it unless the body names it under `## Scope` (R8). Section 16 lists the four files to name there (`docs/v2-plan.md:556`), but not this one.
- CI prints the expected table, so a builder is not stuck. This is old for 16, 17 and 19. For 21b, it follows from the row #73 now asks for.
- 21b also does not say which row `ops` gets (kind and edges). Design §6.6 has no `ops`. A RuleTester case beside the rule (`module-boundaries.test.js`) is not covered by the test-beside-a-listed-file rule, which takes only `.ts`, `.tsx` and `.mjs` tests (`plan-scope.mjs:35`).

Fix in a later docs PR: list `docs/architecture.md` (the module table) in the four sections' "May touch" and in `plan-scope.json`, and give `ops`'s row in 21b.

**N3. The id's number now means "the PR whose review asked for the case", which the case format defines otherwise.** `evals/planted/README.md:63` says `source` is "the review that made the break". The plan sentence (`docs/v2-plan.md:558`) gives the new meaning in its own words, and nothing reads the number. Making README:63 say "the review that made or asked for the case" would make the two agree. Also, #65 S1 first asked for a case in every folder, and #72 S1 asked that the case need the folder's own line, so `p72` is the closer choice.

## Not verified

- A real PR 16 in CI. I ran its case locally, as the `planted-defects` job runs it (16).
- Cases for `chat`, `ai` and `ops`. For `ops`, I checked the lint lines on one file (17), not a full planted run.
- Whether N1's race also happens with the git on CI runners. CI never runs `add-case.mjs`.
- Section 15's live scenario. #71 is open, and the claim rests on the code, the two tests (20) and #71's live run.
- A CodeRabbit review of this head: there is none.

```json
{
  "verdict": "pass with conditions",
  "commit": "4902d30daef08e420116b10ecdd9261a331a8218",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "scripts/guards/README.md Who adds what and add-case.mjs still send a planted case to a harness PR, a route refused for 16, 17, 19 and 21b; fix in a harness PR before plan PR 16",
      "evidence": [
        { "file": "scripts/guards/README.md", "line": 174 },
        { "file": "evals/planted/add-case.mjs", "line": 84 },
        {
          "command": "node <base>/evals/planted/run.mjs --root . --head-cases evals/planted/cases --base 4902d30 --only p72-lint-module-edge-stats (the stats case alone, as a harness PR)",
          "output": "STALE p72-lint-module-edge-stats: the defect no longer applies (3-way: error: apps/api/src/modules/stats/stats.module.ts: does not exist in index ...), exit 1"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "add-case.mjs reports a CAUGHT case as not caught: git stash create exits 1 right after its own git apply -R (stale index, git 2.43)",
      "evidence": [
        { "file": "evals/planted/lib.mjs", "line": 296 },
        { "file": "evals/planted/add-case.mjs", "line": 70 }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Sections 16, 17, 19 and 21b leave out docs/architecture.md, whose module table each of them must change (module-table fails)",
      "evidence": [
        { "file": "docs/v2-plan.md", "line": 556 },
        { "file": "docs/v2-plan.md", "line": 689 }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The case format says source is the review that made the break; the p72 cases carry the review that asked for them",
      "evidence": [{ "file": "evals/planted/README.md", "line": 63 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "Only docs/v2-plan.md and docs/process/plan-scope.json, the PR's subject; route none; labelled harness for plan-scope.json"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "No code changes; the changed data is checked by the existing scope guard, run 14 times (R1-R14) and in the guards self-test, 90/90"
    },
    "failing_first": {
      "result": "pass",
      "reason": "main's plan-scope.json refuses the stats case.json and the 21b paths (R3, R11, exit 1) that the head accepts (R1, R9, exit 0); the planted self-test fails on a stats folder with no case (11)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "The brief's n/a: the diff is Markdown and JSON only, with no code comment; the validator takes only pass or fail here"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..4902d30: no leaks; no .env tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "Item 2's scratch case stands in: p72-lint-module-edge-stats is accepted by the self-test and the scope guard as plan 16, and CAUGHT locally and as planted-defects runs it (14, 15, 16)"
    }
  }
}
```

Verdict: pass with conditions

