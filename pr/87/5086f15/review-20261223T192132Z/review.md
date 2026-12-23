# Review 6485577025 on #87

- Reviewed commit: `5086f15deaa4d51349ef4cff31d8c920a154a3dd`
- Submitted: 2026-12-23T19:21:32Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6485577025

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 5086f15deaa4d51349ef4cff31d8c920a154a3dd, run in a fresh scratch clone on codebox, merged with `main` 1d84330 (the same tree: `git merge-tree` gives `3cd6e49`, the head's own tree).

**Verdict: pass with conditions.** B1 is gone: with the bound reverted, a press during the builder's first read now waits for that read. That gives three whole cards and twenty rows, and nothing gets stuck. The new test is red on `83f4b38`'s panel and green in 20 of 20 runs here. One condition (S1): the test checks only the end state. A later change could make the panel first say "No bowl on the menu fits…" and then the real count, and every test would still pass.

This closing re-review covers the two commits `83f4b38..5086f15`. Logs: [review](https://github.com/KaneNguyen03/poke-life/tree/6974e4e3fab2b5ec20d28df3ad58672292d8dfe9/pr/87/5086f15/review-20261223T191847Z) · [live](https://github.com/KaneNguyen03/poke-life/tree/b3969d53c2a404d31004af7133d3c661245539ce/pr/87/5086f15/live-20261223T191847Z) (`10-table.md`). No command had an `ANTHROPIC_*` variable in its environment, and nothing called a model.

## What I ran

| Check | Result |
| --- | --- |
| `npm ci`, `npm run lint`, `npm run typecheck` | 0, 0, 0 |
| `npm test` | 0: config 99, contracts 11, domain 204, api 18 + 135, web 636 |
| `npm run build`, then `npm run lint` | 0, 0 |
| `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0: 32 files, 341 tests |
| `npm run test:e2e` | 0: 30 passed |
| `npx playwright test e2e/ai-suggest.spec.ts`, 20 times (runs 15-20 with a `node` busy loop on one core, killed by its pid after each run) | 20 of 20 exit 0, 8 passed each; 0 failures |
| The new test on `83f4b38`'s `SuggestPanel.tsx` (`-g "a press before the builder"`) | exit 1 at `:386`: expected "Suggestions for 600 kcal: 3", received "No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet." |
| `guards.test.mjs`; `plan-scope.mjs --pr 87`; `pr-title.mjs` | 94/94; `Route: fix between plan PRs. 9 changed.`; title ok |
| CI on 5086f15 (each run's `head_sha` read) | all pass: CodeRabbit, agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `review-verdict` skipped CodeRabbit's review |
| Hygiene | gitleaks: no leaks; the added-comment grep on `83f4b38...5086f15` finds nothing; no merge commit |

**Mutants.** Each was made alone in `SuggestPanel.tsx`; e2e ran after `npm run build -w @poke-life/web`:

| Mutant | Unit (27) | e2e (8) |
| --- | --- | --- |
| M6 `refetchOnMount: false` dropped | green | **red**: test 4 (`:266`), `:358` |
| M13 guard released before the re-read | green | **red**: test 4, `:336` |
| M7 status keeps its look when closed | **red**: `:296` | **red**: test 7 (`:463`), `:501` |
| M10 closed body keeps `flex flex-col gap-5` | **red**: `:296` | **red**: test 7, `:501` |
| R1 rows sorted by id | **red**: 4, the row test for each language pair (`:357`) | |
| X1 re-read removed | green | **red**: test 4, `:323` |
| **X2 re-read skipped while the page has no list** (`catalog.data !== undefined &&`) | green | **green** (S1) |

## The five items

1. **B1 is gone.** The builder's first GET `/ingredients` was held for 5 s and for 8 s.
   - **Presses during the hold:** I pressed at 0.3 s and 0.5 s, then at 2.0, 4.0 and 4.8 s into the 5 s hold, at 4.0 and 7.6 s into the 8 s hold, and once at 6.0 s, after the 5 s hold had ended.
   - **The answer:** every press gives "Finding bowls…" then "Suggestions for 600 kcal: 3", each said once, shown 0.1-0.3 s after the hold ends.
   - **The cards and the builder:** 3 cards with 3, 4 and 4 items, 20 builder rows, 1 read (the re-read joins the page's read), and no "Loading the ingredients…" left.
2. **The new test.**
   - It is red on `83f4b38`'s panel and green at the head in 20 of 20 runs, 6 of them with a busy core.
   - It would not pass with the cards shown and the builder empty: it expects every catalog row (`:390`).
   - It does pass for a wrong reason: X2 shows "No bowl on the menu fits…" for 4.5-7.5 s, then "Suggestions…: 3", and the test still passes (S1).
3. **Only the bound left.**
   - `SuggestPanel.tsx` differs from `eb15c73` by the one import line and nothing else.
   - `e795526` is the exact reverse of `14bff16` (`diff` of the two patches: only the `index` line differs).
   - The bound's e2e test is gone. Everything else is still there: S1 (test 4), S2 (unit `:296` and e2e test 7), N4 (the fixture) and the import walk (`:145`).
   - M6, M13, M7, M10 and R1 each still turn a test red.
   - No cycle in `apps/web/src`: 0 in two scans (67 files with value imports, 115 with tests and type-only imports).
4. **The body.**
   - **Blast Radius is true.** With no list loaded, the re-read joins the page's read: 1 read in every case above. With a list loaded, `refetch()` cancels a refetch in flight and starts a new one.
   - **The limit** is named with my first review's figures: 4 requests and 7.4 s on a failure, and "Finding bowls…" with presses refused on a hang. One path it does not name: a press before the first read waits for the page's own read, its retries included.
   - **No current 3 s limit or cancel.** No line says "3 s". Line 12 names "a time limit, then a cancel" only as what was reverted.
   - **Length and figures:** 41 lines, 40 of them the author's (26 not blank). Its figures match mine: web 636, integration 341, e2e 30/30, 8/8, 496 changed lines (54 cases, 209 e2e, 151 unit), `Route: fix`, 9 files.
5. **Nothing else moved.**
   - **Diff:** `83f4b38...5086f15` holds only the revert and the new test, in `SuggestPanel.tsx` and `e2e/ai-suggest.spec.ts`.
   - **Planted cases:** both apply by hand and turn their named test red. Both are `CAUGHT` in `planted-defects` run 51404426986 on 5086f15.
   - **Live, no key:** 700 card = builder 700 = admin `totalKcal` 700; 200, 200, 200 then 429 with the message. 15 `connect()` calls, all to this checkout's Postgres on 127.0.0.1; 0 outbound.
   - **Look:** the cards and the closed panel at 1440 and 390 px, light and dark, en and vi, in three states (24 captures).
     - 23 of 24 match `main` exactly.
     - vi light 1440 open differs by 116 px, at most 2/255 per channel. Two captures of one `main` build differed in that cell by 110-116 px in my last round. Two captures of this head differ by 13 px at the vi chip corner.
     - The closed panel's height equals `main`'s in 8 of 8.
   - **CodeRabbit** reviewed this head (6484863495).
     - Inline 5036905966 (`ai-suggest.spec.ts:375`, "synchronise the hold with the suggestion response") is real in principle but did not occur: N1.
     - Inline 5035615907 (`ingredients-query.ts:8`, forward the abort signal) carries over from `83f4b38`. It was written about the cancel that `e795526` removed, so it no longer applies here.

## Should fix

**S1. The new test checks the end state only, so a press before the first read can be said twice with every test green.**
- `e2e/ai-suggest.spec.ts:361` holds the first read and presses, then expects the final status (`:386`), the cards and the rows. It does not record what the status region says in between.
- **X2:** add `catalog.data !== undefined &&` to the re-read's condition, so the panel skips the re-read while the page has no list.
- **What a customer then sees and hears** (live, holds of 5 s and 8 s): "No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet." at 0.5-0.8 s, then "Suggestions for 600 kcal: 3" after the hold. The same 3 cards and 20 rows follow.
- **What catches it:** nothing. All 27 unit and 8 e2e tests pass, and the test's title, "waits for that read", is no longer true.
- **Fix:** in that test, `const said = await recordAnnouncements(panel)` before the press, and `expect(await said()).toEqual(['Finding bowls…', found])` at the end. The helper is already in the file.

## Notes

**N1. The 5 s hold starts when the first read is intercepted, not at the press** (`ai-suggest.spec.ts:375`; CodeRabbit 5036905966).
- If opening the panel and the answer took more than 5 s, the "Loading the ingredients…" assertion would fail on correct code.
- Here the press comes 0.3-0.5 s after the hold starts. 20 of 20 runs passed, 6 with a busy core.
- A gate released when the suggestions response arrives would remove the timing.

## Not verified

- **Screen reader:** none was run. "Said" means the status region's text changes, recorded with a MutationObserver.
- **Model:** no model answer; the API ran with no key.
- **Browser:** Chromium only.
- **Load:** a slow first read was simulated by routing in the browser; I did not test real network conditions or a loaded CI runner.
- **Scope:** I did not repeat the checks of `eb15c73` or `83f4b38` that these two commits do not touch (N2 catalog change, N9 announcements, the 40 cells).

```json
{
  "verdict": "pass with conditions",
  "commit": "5086f15deaa4d51349ef4cff31d8c920a154a3dd",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the early-press test checks only the end state: skipping the re-read while no list is loaded says 'No bowl on the menu fits…' then the count, and every test passes",
      "evidence": [
        { "file": "e2e/ai-suggest.spec.ts", "line": 361 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/b3969d53c2a404d31004af7133d3c661245539ce/pr/87/5086f15/live-20261223T191847Z" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the 5 s hold starts at interception, not at the press; 0 failures in 20 runs, 6 with a busy core",
      "evidence": [{ "file": "e2e/ai-suggest.spec.ts", "line": 375 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "Route: fix, 9 files all named; 83f4b38...5086f15 touches only SuggestPanel.tsx (the revert) and e2e/ai-suggest.spec.ts" },
    "tests_added": { "result": "pass", "reason": "the early-press e2e test at :361 pins B1's end state; S1, S2, N4 and the import-walk tests are still there" },
    "failing_first": { "result": "pass", "reason": "the new test is red on 83f4b38's panel (exit 1 at :386, 'No bowl on the menu fits…') and green at the head" },
    "no_comments": { "result": "pass", "reason": "the added-comment grep on 83f4b38...5086f15 finds nothing" },
    "no_secrets": { "result": "pass", "reason": "gitleaks: no leaks in origin/main..HEAD" },
    "live_scenario": { "result": "pass", "reason": "700 kcal card, builder 700, admin totalKcal 700, 200 200 200 429 with the message, 0 outbound connections" },
    "regression_case": { "result": "pass", "reason": "Route: fix; p85-suggest-card-unknown-item and p85-suggest-status-hidden-when-closed put their bugs back and are CAUGHT by the fix's tests in this PR's planted-defects run 51404426986 on 5086f15" }
  }
}
```

Verdict: pass with conditions

