# Review 6484225020 on #87

- Reviewed commit: `83f4b3850f7652026b3fa70ed19cc50022b566c0`
- Submitted: 2026-12-23T17:51:49Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6484225020

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 83f4b3850f7652026b3fa70ed19cc50022b566c0, run in a fresh scratch clone on codebox, merged with `main` 1d84330 (the same tree: `git merge-tree` gives `57e0d5e`, the head's own tree).

**Verdict: fail.** S1, S2 and N4 are closed, the move removes the cycle, and every check passes. But the new 3 s bound cancels whatever `/ingredients` fetch it joined. When the builder's own first load is still in flight, the cancel throws that load away. The builder then stays on "Loading the ingredients…" with no rows, and the panel says no bowl fits (B1). `main` and `eb15c73` both load the builder in the same case. CodeRabbit found the same thing on this head.

This re-reviews the five commits `eb15c73..83f4b38` only. Logs: [review](https://github.com/KaneNguyen03/poke-life/tree/1316a3b9e95ea0f1e94247bb3677b0ba6ee37719/pr/87/83f4b38/review-20261223T174943Z) · [live](https://github.com/KaneNguyen03/poke-life/tree/0dfbe539944727e2a047921f970a78fba2208cb5/pr/87/83f4b38/live-20261223T174943Z) (`10-table.md`). No command had an `ANTHROPIC_*` variable in its environment, and nothing called a model.

## What I ran

| Check | Result |
| --- | --- |
| `npm ci`, `npm run lint`, `npm run typecheck` | 0, 0, 0 |
| `npm test` | 0: config 99, contracts 11, domain 204, api 18 + 135, web 636 |
| `npm run build`, then `npm run lint` | 0, 0 |
| `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0: 32 files, 341 tests |
| `npm run test:e2e` | 0: 30 passed |
| `npx playwright test e2e/ai-suggest.spec.ts`, three times | 8, 8, 8 passed |
| `guards.test.mjs`; `plan-scope.mjs --pr 87`; `pr-title.mjs` | 94/94; `Route: fix between plan PRs. 9 changed.`, both cases "added and named"; title ok |
| CI on 83f4b38 (each run's `head_sha` read) | all pass: CodeRabbit, agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. The first `pr-guards` run (51379660153) failed on the body before `ingredients-query.ts` was named. 51380035235 passes after the body edit. `review-verdict` skipped CodeRabbit's review |
| Hygiene | gitleaks: no leaks; the added-comment grep finds no line in `eb15c73...83f4b38`; no merge commit |

**Mutants.** Each was made alone in `SuggestPanel.tsx` and run in unit, then in e2e after `npm run build -w @poke-life/web`:

| Mutant | Unit (27) | e2e (8) |
| --- | --- | --- |
| M6 `refetchOnMount: false` dropped | green | **red**: test 4 (`:266`), `:358`, reads 2 |
| M13 guard released before the re-read | green | **red**: test 4, `:336`, asked 3 |
| M7 status keeps its look when closed | **red**: "shows nothing of its body in a closed panel…" (`:296`) | **red**: test 6 (`:494`), `:532` |
| M10 closed body keeps `flex flex-col gap-5` | **red**: the same test | **red**: test 6, `:532` |
| R1 rows sorted by id | **red**: 4, the row test for each language pair (`:357`) | |
| B2 limit 30 s | green | **red**: the new test (`:361`), `:414` |
| B4 no `cancelQueries` | green | **red**: `:416` |
| B6 no `.catch` on the race | green | **red**: `:414` |
| B8 no race (no limit) | green | **red**: `:414` |
| B3 limit 1 s | green | green (N2) |
| B7 cancel with `revert: false` | green | green |
| B1 `retry: false` dropped; B5 no `clearTimeout` | green | green: equivalent mutants, because `queryClient.query` defaults `retry` to `false` and a late timer resolves a promise nobody awaits |

## The six items

1. **S1.** M6 and M13 each turn test 4 red, at `:358` and `:336`. Neither count is circular. `reads` and `asked` are counted by the route handlers. Holding `/auth/refresh` until the catalog has answered makes the reload race deterministic.
2. **S2.**
   - M7 and M10 each turn a test red in both suites: unit `:296` and e2e test 6 at `:532`.
   - The unit test pins the class strings (`contents`, `sr-only`).
   - The e2e test pins the distance from the toggle's bottom to the panel's content-box bottom, at 0. That compares two edges of different elements against a constant, so it does not drift with the panel's own height.
3. **The bound.**
   - **Failing re-read:** 1 read, the answer is shown right after the failure and said once, and the next press goes through.
   - **Hanging re-read:** the answer is shown at 3.09 s. The request is **not** aborted: it finished at 5.5 s, because `publicGet` takes no signal (N1). That late list changes nothing: the dropped card stays dropped and the builder does not learn the ingredient.
   - **The edge:** 2.9 s gives whole cards (twice). 3.1 s drops the card (twice). The answer is shown at 3.05–3.12 s either way.
   - **The guard:** presses during a failing, hanging or 2 s re-read send no POST. That holds with the panel closed and with the target moved. The guard is released in every ending, a page left included.
   - **A dropped card:** nobody is told. The count covers offered cards only, said once. When all are dropped the line reads "No bowl on the menu fits…" (B1).
   - **Ordinary case:** 0 extra reads.
   - **The new failure:** a slow first load of the builder (B1).
4. **The move.**
   - **No cycle.** Two import-graph scans of `apps/web/src` (Tarjan over 67 files with value imports, and over 115 files with tests and type-only imports) find no cycle. At `eb15c73` the first scan found the panel ↔ page cycle.
   - **Chunks.** Builds at `14bff16` and `c705e3c` have 7 files each. The 5 lazy chunks are byte-identical once hash names are normalised. The index grows 653,156 → 653,160 bytes, with one `queryKey:[\`ingredients\`]` factory in each, moved ahead of the violations code; the rest differs in minified names only.
   - **One key.** Every reader (page, panel, cart and checkout through the page's re-export) builds the query from the one factory, so the cache is shared.
   - **Costs as at `eb15c73`:** first load 1 read, language switch 0, leave and return 1, focus 1, reloads 1/1/1, re-read 1.
5. **N4.** R1 is red in 4 unit tests.
6. **Nothing else moved.**
   - **Diff:** `eb15c73...83f4b38` holds only the five files.
   - **Planted cases:** both apply by hand and turn their named test red (the N9 case now also reddens the S2 test). Both are `CAUGHT` in `planted-defects` run 51379660149 on 83f4b38.
   - **Look:** the cards and the closed panel at 1440 and 390 px, light and dark, en and vi, in three states each (24 captures):
     - 21 or 22 of 24 match `main` exactly, depending on the capture.
     - The rest are all 1440 px open-cards cells: 13–116 px at Δ ≤ 2/255.
     - The same cells differ between two captures of one head build (23 px en light, 13 px vi dark) and between two captures of `main` (107 px, 110 px).
     - Two builds of one commit are byte-identical (`diff -r` of two head builds).
     - The author's 13 px on the vi chip corner (x 302–309) shows up between two captures of the head too, so it is noise.
     - The closed panel's height equals `main`'s in 8 of 8.
   - **Live, no key:** 700 card = builder 700 = admin `totalKcal` 700; 200, 200, 200, 429 with the message. 29 `connect()` calls, all to this checkout's Postgres on 127.0.0.1; 0 outbound.
   - **Body:** 40 lines, 39 the author's (25 not blank). Its figures match mine: web 636, integration 341, e2e 30/30, 8/8 three times, 540 changed lines (54 cases, 240 e2e, 151 unit). Its "Blast Radius" line is not true (B1).
   - **CodeRabbit** reviewed this head (6483235912). Inline 5035615891 is B1, reproduced. Inline 5035615907 is N1, reproduced.

## Blockers

**B1. The re-read's cancel can throw away the builder's first load and leave it on "Loading the ingredients…".**
- **How it happens:** `queryClient.query` (`SuggestPanel.tsx:336`) joins any `['ingredients']` fetch in flight. At 3 s, `cancelQueries` (`:340`) cancels that fetch with `revert: true`, whoever started it.
- **The trigger:**
  - The customer presses "Show suggestions" before the builder's first GET `/ingredients` has answered.
  - The answer then names ingredients the page does not know yet; with no list loaded, that is every card.
  - The re-read joins the builder's load and cancels it.
  - The query reverts to "no data, idle", and nothing fetches it again until a window focus.
- **Live** (first GET held 5 s and 8 s, press at 0.2–0.5 s):
  - The answer comes at 3.3 s: "No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet." All three real cards are dropped.
  - At 11 s and 14 s the builder still shows "Loading the ingredients…" with 0 rows, although its GET finished at 5.1 s and 8.2 s.
  - A `visibilitychange` event loads the 20 rows.
  - The same probe on `eb15c73`'s build shows 3 cards at 5.3 s and 8.2 s and 20 rows. `main` makes no re-read.
- **Odds:** it needs the first read to be slower than the answer plus 3 s. At Slow 3G settings the ordinary read already takes 2.1 s, so one lost packet is enough.
- **Fix:** do not cancel a fetch the re-read joined: record `isFetching` before the re-read, and cancel only a fetch it started (CodeRabbit's suggestion). Alternatively, when the page has no list yet, wait for the page's load instead of re-reading.
- **Test:** an e2e that holds the first GET `/ingredients` for 5 s, presses at once, and expects the builder's rows and the cards after the hold.

## Notes

**N1. The cancel stops waiting but does not abort the request** (`ingredients-query.ts:8`, `client.ts:244`; CodeRabbit 5035615907).
- The `queryFn` ignores React Query's signal, and `publicGet` passes none to `fetch`.
- A hung re-read stays open until the server answers, and each later re-read can open another; the suggestions limit of 3 a minute bounds how many.
- Forwarding the signal is right, but only after B1. Otherwise the cancel would also abort the builder's own first load on the network.

**N2. The 3 s limit, as a design.**
- The ordinary GET of the 4.9 KB list takes 13–94 ms unthrottled, 0.18 s on Fast 4G and 0.6 s on Fast 3G. At Chrome's Slow 3G settings (2,000 ms latency, 400 kbps) it takes 2.13–2.16 s.
- So 3 s leaves 1.4× a Slow 3G read, and one retransmission (at least 1 s) passes it. The card with the new ingredient then drops silently.
- I would choose about 10 s: 4–5 Slow 3G reads. The customer is already waiting on "Finding bowls…", and the limit only has to end a hang.
- No test pins the value: a 1 s limit (B3) passes all 8 e2e tests.

## Not verified

- **Screen reader:** none was run.
- **Model:** no model answer; the API ran with no key, and model-shaped answers were routed in the browser.
- **Browser:** Chromium only.
- **Network:** a slow or broken network was simulated by routing and by Chrome's throttling presets, not by a real mobile link.
- **Scope:** checks of `eb15c73` that these commits do not touch (N9 announcements, the 40 cells) were not repeated.

```json
{
  "verdict": "fail",
  "commit": "83f4b3850f7652026b3fa70ed19cc50022b566c0",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "the re-read's 3 s cancel discards a builder first load it joined: builder stuck on 'Loading the ingredients…', panel says no bowl fits",
      "evidence": [
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 340 },
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 336 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/0dfbe539944727e2a047921f970a78fba2208cb5/pr/87/83f4b38/live-20261223T174943Z" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the cancel stops waiting but does not abort the HTTP request: the queryFn and publicGet take no signal",
      "evidence": [{ "file": "apps/web/src/features/bowl-builder/ingredients-query.ts", "line": 8 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "3 s is 1.4x the ordinary read at Slow 3G settings (2.1 s); about 10 s would end a hang without dropping a card on one retransmission",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 44 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "Route: fix, 9 files all named; eb15c73...83f4b38 touches only the five files; nothing under apps/api or packages" },
    "tests_added": { "result": "pass", "reason": "S1: reload and held re-read in e2e test 4; S2: unit closed-markup test and e2e space under the toggle; N2: the new bound e2e test; N1: the import-walk unit test; N4: the fixture" },
    "failing_first": { "result": "pass", "reason": "the author's verification comment and fix logs show each new test red on the code before it (M6 :358, M13 :336, M7/M10 :532, 4 reads before the bound, the cycle test before the move) with exit codes" },
    "no_comments": { "result": "pass", "reason": "the added-comment grep finds no line in eb15c73...83f4b38" },
    "no_secrets": { "result": "pass", "reason": "gitleaks: no leaks in origin/main..HEAD" },
    "live_scenario": { "result": "pass", "reason": "700 kcal card, builder 700, admin totalKcal 700, 200 200 200 429 with the message, 0 outbound connections" },
    "regression_case": { "result": "pass", "reason": "Route: fix; p85-suggest-card-unknown-item and p85-suggest-status-hidden-when-closed put their bugs back and are CAUGHT by the fix's tests in this PR's planted-defects run 51379660149 on 83f4b38" }
  }
}
```

Verdict: fail

