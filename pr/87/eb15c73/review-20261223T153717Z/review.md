# Review 6482249406 on #87

- Reviewed commit: `eb15c73d587228d9a17d7b7dd15feab5132aaac4`
- Submitted: 2026-12-23T15:37:17Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6482249406

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit eb15c73d587228d9a17d7b7dd15feab5132aaac4, run in a fresh scratch clone on codebox, merged with `main` 1d84330 (the same tree: `git merge-tree` gives `a6186ac`, the head's own tree).

**Verdict: pass with conditions.** N2 and N9 are fixed for the customer, S1's row test now fails for every row mutant the brief names, and every check passes on the head. Two rules this pull request adds are pinned by no test, so a later change could undo them with CI green. The first is the re-read's request discipline (S1). The second is the closed panel's look (S2).

Logs: [review](https://github.com/KaneNguyen03/poke-life/tree/f5f116c1e45fc0ecb97915c00d3781b244666372/pr/87/eb15c73/review-20261223T153419Z) · [live](https://github.com/KaneNguyen03/poke-life/tree/a171aa1f719dbb73d202cb1ae562811160ab2843/pr/87/eb15c73/live-20261223T153419Z) (`10-table.md` is the comparison table). Every command ran with no `ANTHROPIC_*` variable in its environment, and no command made a model call.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | 0, 0 |
| Unit | `npm test` | 0: config 99, contracts 11, domain 204, api 18 + 135, web 634 |
| Build, then lint | `npm run build`, `npm run lint` | 0, 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0: 32 files, 341 tests |
| e2e | `npm run test:e2e` | 0: 29 passed |
| The panel's spec | `npx playwright test e2e/ai-suggest.spec.ts`, three times | 7, 7, 7 passed |
| Isolated runs | `npx vitest run` of `SuggestPanel.test.tsx` alone, then of `BowlBuilderPage.test.tsx` alone | 25 passed, 17 passed |
| Guards | `guards.test.mjs`; `plan-scope.mjs --pr 87`; `pr-title.mjs --title …`; `harness-change.mjs` | 94/94; exit 0, `Route: fix between plan PRs. 8 changed.`, both cases "added and named"; title ok; the 4 case files |
| CI on eb15c73 | `gh pr checks 87`, with the run's `head_sha` read for each run | all 23 pass: CodeRabbit, agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-v1, qa-scripts, typecheck, unit, planted-defects-db, planted-runner-selftest, pr-title, review-scorer-selftest, secret-scan. `review-verdict` was skipped for CodeRabbit's review |
| Hygiene | `gitleaks git . --log-opts=origin/main..HEAD`; `git ls-files`; added-comment grep; `npm audit --omit=dev` | no leaks in 4 commits; only `.env.example`; no code comment (the only hits are the two review URLs in `case.json`); 1 low advisory, as on `main` (CI's `--audit-level=high` passes) |

**One break per job the PR touches** (each made alone, then reverted): web lint, an unused variable: exit 1, `SuggestPanel.tsx:43:7 'unusedBreak'`. Web typecheck, `ingredients: number`: exit 2, TS2322. Web build, an import of a missing page: exit 1. e2e lint, an unused variable: exit 1. e2e typecheck, `isSuggest` returns `number`: exit 2. Unit and e2e are covered by the mutants below. `planted-defects` is covered by the two cases.

**S1, the row's test** (each change made alone in `SuggestPanel.tsx`, then `npx vitest run src/features/ai-suggest`, 25 tests):

| Mutant | Unit | Red tests |
| --- | --- | --- |
| Q31, always English | exit 1 | 2: page vi, asked en and vi |
| Q32, the asked language | exit 1 | 2: page en asked vi, page vi asked en |
| Q19, "×n" dropped | exit 1 | 4 (each language pair) |
| Q20, every card shows the first card's items | exit 1 | 4 |
| Q27, the next card's items | exit 1 | 4 |
| Q28, "×n" on the next item | exit 1 | 4 |
| Q29, "×1" shown | exit 1 | 4 |
| Q30, reversed | exit 1 | 4 |
| R2 (mine), English when asked in English, else the page's language | exit 1 | 1: page vi, asked en |
| R3 (mine), "×n" read from the first card that has the item | exit 1 | 4 |
| R4 (mine), a two-item card drops its last item | exit 1 | 4 |
| R1 (mine), items sorted by ingredient id | **exit 0** | none. e2e test 1 is red (`ai-suggest.spec.ts:138`) (N4) |

The red test is always "on a page in %s, draws each card's own items in the answer's order…" (`SuggestPanel.test.tsx:321`). It is not true by construction. Its expected rows come from the answer's items and the fixture catalog through its own `NAME_IN` and "×n" rule. They do not come from the panel's output or from `localName`.

**The new N2 and N9 logic** (unit first, then, for the unit survivors, `npm run build -w @poke-life/web` and the 7 e2e tests):

| Mutant | Unit | e2e |
| --- | --- | --- |
| M1 `madeOf` with `some` | killed | |
| M2 the view does not filter (the N2 case) | killed | |
| M3 re-read removed | survived | killed: test 4, "New bowl" not visible |
| M4 re-read on every answer | survived | killed: test 4, `reads` 1, not 0 |
| M5 re-read not awaited | survived | killed: test 4, said sequence |
| **M6 `refetchOnMount: false` dropped** | survived | **survived** (S1) |
| **M7 the status keeps its look when closed** | survived | **survived** (S2) |
| M8 cards drawn while closed | killed | |
| M9 form shown while closed | killed | |
| **M10 the closed body keeps `flex flex-col gap-5`** | survived | **survived** (S2) |
| M11 body `hidden` when closed (the N9 case) | killed | |
| M12 no status region while closed | killed | |
| **M13 the guard is released before the re-read** | survived | **survived** (S1) |

## The nine items

1. **Verification:** every figure in the body matches mine (above).
2. **S1:** the eight named mutants and three of my own are red in unit. My fourth, a sort by id, is caught only by e2e (N4). No assertion is circular.
3. **N2, live, with a real catalog change** (the 5 proteins archived before the builder loads, restored after, then a 650 kcal ask):
   - **`main`:** the cards drop the protein rows ("Brown rice", "Ponzu ×2"). "Use this bowl" loads tuna ×3, and the builder says "An ingredient is no longer on the menu. Remove it." with "Add to cart" disabled.
   - **Head:** 1 GET `/ingredients` and 1 POST. The 3 cards are whole ("Tuna ×3"). The builder shows brown-rice 1, tuna 3, ponzu 2 at 650 kcal, with no unknown line and "Add to cart" enabled.
   - **Request counts against `main`:** an ordinary ask makes 0 extra reads on both. A builder load makes 1 read on both. So do 3 reloads (1 each), a language switch (0), leaving and coming back (1), and a window focus (1).
   - **Re-read cases** (routed in the browser):
     - Still unknown: 1 read, the card is dropped, and the count is said once.
     - All three dropped: 1 read, and the empty-answer line is said once.
     - Slow, 6 s: 1 read, and "Finding bowls…" holds until it arrives.
     - Fails: 4 reads, because React Query retries, and the answer comes 7.4 s late (N2).
     - Hangs: "Finding bowls…" for 30 s or more, and a second press sends nothing (N2).
     - A focus refetch in flight when the answer arrives: 2 reads and a correct result.
     - The target moved during the re-read: "You changed…" is said, with no second POST.
   - **No loop:** each probe watched for 8 s after the final line and saw no further read.
   - **Left-out cards:** the status line counts only the offered cards, and the customer is not told one was left out. Design §9.2 already drops invalid bowls silently, and §9.1 allows 1-3, so I make no finding.
4. **The import cycle** (`SuggestPanel.tsx:38` ↔ `BowlBuilderPage.tsx:27`):
   - It is the first value-import cycle in `apps/web/src`: 1 on the head, 0 on `main`, by my scan of 66 files.
   - `docs/architecture.md` lets a feature import other features and lets pages export query factories. It says nothing on cycles, and no lint rule in the repository speaks of them.
   - It costs nothing today. The production build has the same chunks (index 652.92 kB against 652.71 kB, with both modules in it on both). Each test file passes alone. Vite HMR hot-updates both files with no full reload, as on `main`.
   - Rank: Note (N1).
5. **N9:**
   - **The tree:** the CDP accessibility tree has one `status` region inside the panel, closed and open. It is polite and not focusable. The page's other `status` region is outside the panel.
   - **Each kind is said once on arrival, open and closed:** the count, the empty answer, the rate limit and the error. Opening, then closing and opening again, adds nothing.
   - **"You changed the target…"** is said once, open. It cannot happen closed, because the form is hidden.
   - **A language switch** re-says the status in Vietnamese, open and now also closed. The language line itself is not in the region.
   - **Keyboard:** Tab from the closed toggle goes to the builder's "Add" button.
   - **Layout:** the closed status box is 1×1, absolute, with 0 px sideways scroll. The closed panel's height equals `main`'s in 40 of 40 cells.
   - **No screen reader was run** by me either. Announcements were read with a MutationObserver and the accessibility tree.
6. **The look:**
   - **Captures:** 24 against `main`, at 1440 and 390 px, light and dark, en and vi, in three states: cards open, closed fresh, and closed after an answer.
   - **21 of 24 differ by 0 pixels.**
   - en-light-1440 open differs by 23 pixels and vi-light-1440 open by 116, at Δ ≤ 2/255. The same pixels differ between two captures of one build (head against head: 23 and 38; `main` against `main`: 116), so this is render noise.
   - en-light-390 closed fresh differs by 9 pixels at Δ ≤ 3/255, at the toggle's left edge. It is stable and not visible.
   - **The 40 cells** (the 8 longest names and the 4 longest words of each language, "×2" on two items per card), open and closed: 0 px sideways, 0 split words and 0 elements outside, on both head and `main`.
7. **The planted cases.** Each `defect.patch` applies by hand to the head.
   - `p85-suggest-status-hidden-when-closed` restores `main`'s exact line, `<div id={bodyId} hidden={!open} className="flex flex-col gap-5">`.
   - `p85-suggest-card-unknown-item` restores `main`'s unfiltered view. The re-read stays, so the bug comes back for an ingredient still unknown after it, which is the bug the case names.
   - Each turns exactly the test its `catches` names red, and nothing else (24 passed, 1 failed). That test is this PR's: N2's is new, and N9's gains the `insideHidden` assertion.
   - CI's `planted-defects` run on eb15c73 has both "new in this change" and `CAUGHT` (exit 1, 1.1 s).
   - **`case.json` against the README:**
     - The tier is absent, so `pr`.
     - `source` is `{pr: 85, review, finding}`, and the ids start `p85`.
     - The reviews are #85's 6478353872 (N2) and 6476829271 (N9), and the findings quote their text.
     - This is the review form, not `--escaped`, which is right: a review found both before #85 merged.
   - **S1's mutants in a later harness pull request** is what the README's "Adding a case" and the skill's step 4 ask. They are CAUGHT only by this PR's test, so they cannot be cases on `main` before it merges.
8. **Live, no key:**
   - The 700 kcal card shows 700 (answer 700, 700, 700, fallback). The builder shows 700, and the admin's `totalKcal` is 700.
   - The requests return 200, 200, 200 and 429, with the rate-limit message.
   - The API made 72 `connect()` calls in the whole session, all to its own Postgres on 127.0.0.1, and 0 `sendto()`. Outbound: 0.
9. **Scope and hygiene:**
   - **Files:** the 8 files only. Nothing is under `apps/api/**`, `packages/**` or `shared/ui`; `theme.css` is untouched, and no package is added.
   - **Route and labels:** the route is fix, from a `fix(web):` title with all 8 files named in backticks, and the case folder added and named. The labels are `bug` and `harness`.
   - **The body:** 40 lines, of which 39 are the author's (25 not blank). The headings are in order, and its figures match mine.
   - **Size:** of the 356 changed lines, 54 are the two cases and 126 are the e2e changes (row loop 29, N2 test 62, N9 test 35). The body's "about 120" is true.
   - **CodeRabbit** reviewed this head (6481073378, two inline findings on `SuggestPanel.tsx:369`). Both are real and rare: they are N2 and N3.

## Should fix

**S1. Two request rules of the re-read are pinned by no test.**
- `SuggestPanel.tsx:341` reads the page's query with `refetchOnMount: false`. Without it (M6), a reload of `/build` reads `/ingredients` twice in 2 of 3 reloads, against 1, 1 and 1 on the head and on `main`.
- `SuggestPanel.tsx:371` releases the press guard only after the re-read. Released before it (M13), a second press during a re-read sends a second suggestions request.
- Both mutants keep unit 25/25 and e2e 7/7 green. The double-press e2e test (`ai-suggest.spec.ts:330`) presses only during the POST.
- Fix:
  - an e2e step that reloads `/build` and expects one GET `/ingredients`;
  - in test 4, hold the re-read and press "Show suggestions" twice, then expect one POST.

**S2. The closed panel's look is pinned by no test.**
- The unit test checks only that the region is outside every hidden element and that the form is hidden (`SuggestPanel.test.tsx:267-269`).
- With `className={said.look}` instead of `sr-only` (M7, `SuggestPanel.tsx:134`), the closed panel is 16 px taller before any answer. After one it is 41 px taller, showing "Suggestions for 600 kcal: 1" (1120×25 at 1440 px).
- With the body kept as `flex flex-col gap-5` (M10, `SuggestPanel.tsx:182`), it is 16 px taller.
- Both mutants keep unit 25/25 and e2e 7/7 green.
- Fix: assert the closed markup (`class="sr-only"` on the status, `class="contents"` on the body), or in e2e assert that the closed panel's height after an answer equals its fresh height.

## Notes

**N1. The first import cycle in `apps/web`.**
- `SuggestPanel.tsx:38` imports `ingredientsQuery` from `BowlBuilderPage.tsx`, which imports the panel (`:27`). Nothing forbids it, and it costs nothing measurable today (item 4).
- It does make a module-level use of `ingredientsQuery` in the panel depend on which file loads first.
- Fix: move `ingredientsQuery` to its own module in `features/bowl-builder/`, which the panel already imports for `violations.js`. That is one file more, 9 of the fix route's 10.

**N2. The re-read has no bound** (CodeRabbit's second inline comment, reproduced).
- If it fails, React Query's default 3 retries make 4 GETs, and the answer shows 7.4 s late.
- If it hangs, "Finding bowls…" stays, and every later press is refused (30 s observed). In both cases it is said once.
- It needs a catalog change after the page loaded, then a failing network right after a successful answer.
- Fix: `retry: false` and a time bound on this one refetch, with the answer published in `finally`.

**N3. The check uses the ingredient list captured at the press** (`SuggestPanel.tsx:368`, CodeRabbit's first inline comment, reproduced).
- When the builder's own focus refetch brings the new ingredient while the ask is in flight, the panel still re-reads: 2 GETs where 1 would do. The cards are right.

**N4. The unit fixture lists every card's items in id order, which is also category order** (`SuggestPanel.test.tsx:48`).
- A row sorted by id passes all 25 unit tests, so only e2e test 1 catches it, and only through the API's real answer.
- One card out of id order in `THREE` would let the unit test pin "the answer's order" as its title says.

## Not verified

- **No screen reader.** Announcements are inferred from the region's text changes and the accessibility tree.
- **Real model.** No model answer: the API ran with no key, and "model" answers were routed in the browser.
- **Browsers.** No browser other than Chromium.
- **Network failure.** A real network failure of the re-read was simulated by routing, not by a broken network.

```json
{
  "verdict": "pass with conditions",
  "commit": "eb15c73d587228d9a17d7b7dd15feab5132aaac4",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "refetchOnMount: false and the guard held through the re-read are pinned by no test (M6, M13 survive unit and e2e)",
      "evidence": [
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 341 },
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 371 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/f5f116c1e45fc0ecb97915c00d3781b244666372/pr/87/eb15c73/review-20261223T153419Z" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "the closed panel's sr-only status and contents body are pinned by no test (M7, M10 move it 16-41 px with CI green)",
      "evidence": [
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 134 },
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 182 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "first import cycle in apps/web: SuggestPanel imports ingredientsQuery from the page that imports it",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 38 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the re-read is unbounded: a failing one makes 4 GETs and 7.4 s of waiting, a hanging one holds the panel",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 369 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the unknown check uses the list captured at the press: one extra GET when a focus refetch already brought the ingredient",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 368 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the unit fixture's items are in id order, so a row sorted by id passes unit and only e2e catches it",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.test.tsx", "line": 48 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "Route: fix, 8 files all named under Scope; nothing under apps/api, packages, shared/ui or theme.css; no package" },
    "tests_added": { "result": "pass", "reason": "N2: a new unit test and e2e test 4; N9: the insideHidden assertion and e2e test 6; S1: the row test runs for 4 language pairs" },
    "failing_first": { "result": "pass", "reason": "the author's logs show the N2 and N9 unit tests red with exit 1 on the code before each fix, and the S1 test red under Q19-Q33" },
    "no_comments": { "result": "pass", "reason": "the added-comment grep finds only the review URLs in the two case.json files" },
    "no_secrets": { "result": "pass", "reason": "gitleaks: no leaks in the 4 commits; no .env tracked" },
    "live_scenario": { "result": "pass", "reason": "700 kcal card, builder 700, admin totalKcal 700, 200 200 200 429 with the message, 0 outbound connections" },
    "regression_case": { "result": "pass", "reason": "Route: fix; p85-suggest-card-unknown-item and p85-suggest-status-hidden-when-closed are new, each puts its bug back, and both are CAUGHT by the fix's tests in this PR's planted-defects run 51351585255 on eb15c73" }
  }
}
```

Verdict: pass with conditions

