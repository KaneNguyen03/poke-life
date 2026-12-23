# Review 6478353872 on #85

- Reviewed commit: `d0cf834e0eed8fd97161de37aa0b1a9d10d4c44e`
- Submitted: 2026-12-23T11:29:53Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/85#pullrequestreview-6478353872

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit d0cf834e0eed8fd97161de37aa0b1a9d10d4c44e, run in a scratch clone of that head merged with `main` (942efe8; the merged tree equals the head's tree), with every `ANTHROPIC_*` variable removed from each command.

**Pass with conditions.** The seven commits fix S1 to S4, N3, N4, N5, N7 and N8 as the author says: every one of my six surviving mutants now turns a named test red, the live scenario still passes with no key and no outbound connection, and the panel reads as a finished screen of this product at 1440 and 390 px, light and dark, in both languages. One condition: the new ingredient list on each card is right on every card I compared, but no test would notice if every card drew the first card's ingredients or dropped "×2" (S1).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, typecheck | `npm ci`, `npm run lint`, `npm run typecheck` | exit 0, 0, 0 |
| Web unit | `npm test -w @poke-life/web` | exit 0: 629 passed |
| Build | `npm run build` | exit 0 |
| Database, integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0; exit 0: 32 files, 341 tests |
| Whole e2e | `npx playwright test` | exit 0: 27 passed |
| CI on `d0cf834` | `gh pr checks 85` | 22 pass: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; CodeRabbit `skipping` |
| The fix commits | `git diff --stat 71403f8 2a020a0` | 6 files, +385 −41: `SuggestPanel.tsx`, `SuggestPanel.test.tsx`, `BowlBuilderPage.tsx` (1 line), `en.json`, `vi.json`, `e2e/ai-suggest.spec.ts`; no package file, nothing under `shared/ui`, `theme.css`, `apps/api/**` or `packages/**` |
| The merge commit | `git diff --name-only 2a020a0 d0cf834` | 16 files of #81 (`evals/review/**`, `scripts/qa/**`, docs, a workflow); none of the PR's 7 files; GitHub reports it verified |
| The whole PR | `git diff --stat 942efe8...d0cf834` | 7 files, +1,161 −1 = 1,162 lines; tests 328 unit + 359 e2e; panel 415 |
| Comments | added lines of `71403f8..2a020a0` matched against `//`, `/*`, `{/*`, `<!--`, `#` | none |
| Secrets | `gitleaks git . --log-opts="71403f8..2a020a0"` | no leaks |
| Strings | the `ai.*` keys of both locale files | 25 and 25, none missing either way, no Vietnamese value equal to its English one |
| Body | `gh pr view 85` | 30 lines, the six headings in order; 1,162, 562 over 600, web 629, integration 341, e2e 27 all match my runs; N1 is under `## Tradeoffs` |
| Author's fix logs | `qa-logs` `pr/85/2a020a0/fix-20261223T103601Z` | 23 files, a red and a green file per finding, no address, port, path or key |

### The live scenario, from `npm run db:reset`, no key, on this head

The API ran under `strace -f -e trace=connect,sendto,sendmsg` and logged `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`.

| Condition | Expected | Seen | Pass |
| --- | --- | --- | --- |
| First card for 700 kcal | 660–740 | 700 kcal | yes |
| Builder after "Use this bowl" | = card | 700 kcal and 105,000 ₫; ponzu ×2, rice ×2, salmon ×1 = the response's items | yes |
| `totalKcal` in the admin tab | 700 | 700 | yes |
| 4th request in a minute | rate-limit message | 200, 200, 200, 429; the message | yes |
| API outbound connections | 0 | 0: 6 connects in the scenario, 22 over all my probes, every one to this checkout's Postgres on loopback; no DNS lookup | yes |

### 1. S1: the six mutants again

Each change made alone, then `npx vitest run src/features/ai-suggest src/features/bowl-builder` (41 tests) and, after `npm run build -w @poke-life/web`, `npx playwright test e2e/ai-suggest.spec.ts` (5 tests); reverted after each. The e2e tests by line: 64 "by keyboard alone, 700 kcal gives fallback bowls…; the second card's button loads that card…", 152 "the 4th request in a minute…", 188 "an empty answer says that no bowl fits…", 243 "a request carries the chosen target, diet and locale; a double press sends one; a changed choice hides the cards…", 313 "at 320 px and 200 % text…".

| # | Change | Red |
| --- | --- | --- |
| Q2 | "Use this bowl" loads the first card whatever was pressed | e2e 64 |
| Q4 | the diet is not sent | e2e 152, 243, 313 |
| Q5 | the locale is always `en` | e2e 243 |
| Q6 | the double-press guard removed | e2e 243 |
| Q7 | a language switch asks again | e2e 243 |
| Q8 | a network failure is retried once | e2e 243 |
| N8 | the ref guard replaced by the old render-closure guard | e2e 243 |
| Q21 | a changed diet keeps the cards | unit "takes the cards away, says so, and asks nothing…"; e2e 243 |
| Q22 | a changed target keeps the cards | unit "takes the cards away…" |
| Q23 | the name carries the page's `lang`, not the asked one | unit "marks the cards' text with the language it was asked in…"; e2e 243 |
| Q24 | the guard never reopens after an answer | e2e 152, 188, 243 |
| Q25 | no line after a language switch | unit "marks the cards' text…"; e2e 243 |
| Q26 | a fallback card keeps its reason | unit "draws each card's ingredients…" |
| Q19 | a card drops "×n" | **none: survived** |
| Q20 | every card draws the first card's ingredients | **none: survived** |

All six survivors of my first review are now killed, and so is N8. One new assertion is true by construction: the unit test "draws each card's ingredients…" (`SuggestPanel.test.tsx:256-258`) reads only the first card, and its three test cards share one item list with one portion each (`SuggestPanel.test.tsx:19`, `39`), so it passes under Q19 and Q20 (S1 below). The S1 tests themselves read their expected values from the response or from literals, never from the panel.

### 2. N8: the guard

Two `click()` calls in one task send 1 request (N8 above turns e2e 243 red with 2). The guard never stays shut: after a 500, a 429 and an aborted connection the next press sends 1 request each time; with a 2 s answer pending, closing and reopening the panel and pressing again sends nothing more, and a press after the answer sends 1. `ask` catches every failure, so the `.then` that reopens the ref always runs.

### 3. S2: stale cards

- Asked at 700 with no diet (3 cards), pressed Vegan, moved the slider to 450: 0 cards, 0 "Use this bowl", the status line says “You changed the target or the diet. Press “Show suggestions” for bowls that fit.” once, 0 requests.
- Back to 700 with no diet: the same 3 cards (identical names, items, kcal and prices), "Suggestions for 700 kcal: 3" announced once, 0 requests. That is right for a customer: those bowls do fit those choices, and asking again would spend one of three requests a minute for the same answer.
- No moment between change and removal: the cards are derived from the controls in the same render (`SuggestPanel.tsx:148-154`). A script that sets the slider and clicks the first card's button in one task loads nothing (builder stays empty).
- Focus: by keyboard or pointer, the slider or the chip has focus when the choice changes, so no focused card is removed (Shift+Tab from a card's button reaches the slider in 5 steps; after ArrowRight focus stays on the slider). Only a script that changes the slider while a card's button holds focus sends focus to the body, and then the status line still announces the change.
- In flight: asked at 700, pressed No seafood while the 2.5 s answer was pending. The answer arrives as the "changed" line with no card ("Finding bowls…", then the changed line), never as cards that fit; releasing No seafood shows the 700 cards it was asked for.

### 4. S3: language

| Asked, then page | Elements whose `lang` differs from the page | The line (page's language) | Requests on the switch |
| --- | --- | --- | --- |
| en, then vi | 3 names (`h3 lang="en"`) and 3 model reasons (`p lang="en"`) | Các gợi ý này bằng tiếng Anh. Bấm “Xem gợi ý” để hỏi lại bằng tiếng Việt. | 0 |
| vi, then en | 3 names and 3 reasons, `lang="vi"` | These suggestions are in Vietnamese. “Show suggestions” asks again in English. | 0 |

A screen reader switches language only on the model's text, the name and the reason. The ingredient names ("Cơm sushi ×2" under a Vietnamese page), the badge, kcal, price and the line follow the page.

### 5. S4: the 40 cells

With three real cards (the API's own fallback answer, replayed so that each cell sends no request), in 5 widths × 4 text sizes × 2 languages: sideways scroll 0 px in 40 of 40, split words 0, elements outside the panel or their card 0. The ingredient rows, which the e2e test at line 313 leaves empty, are included. At 320 px and 200 % the kcal pill is 192 × 106 with the flame above "700 kcal" on one line: legible, one unit, and not a control. At 390 px all 9 panel controls are at least 44 × 44 in light and dark, English and Vietnamese, and Tab gives each of them a `3px solid` ring in the `focus` colour with a 3 px offset (18 of 18).

### 6. The look

- Every card's ingredient row equals its response, in both languages: each item has its drawing (`IngredientDrawing` from `shared/ui`, `aria-hidden`), its name in the page's language beside it, and "×2" where the response says 2 portions (all 6 cards).
- Contrast, measured from the page's own tokens and computed colours at 390 px: every visible text of the panel at least 5.52:1 light and 7.53:1 dark; the slider's track (`line-strong`) 3.20:1 and 3.67:1 against the panel, its fill and thumb (`brand`) 4.13:1 and 5.53:1, the thumb's `surface` ring against the thumb 4.92:1 and 6.15:1; "Show suggestions" border 4.13:1 and 5.53:1, label 6.65:1 and 8.25:1.
- "Show suggestions" is `brand-quiet` with an arrow: it reads as the panel's action, and the only solid control on the page is still "Add to cart" (all 4 scheme and language checks).
- Firefox's rules (`SuggestPanel.tsx:94-97`) style the track, the filled part (`::-moz-range-progress`) and the thumb with its ring, and the input is `appearance-none`, so they are complete. The only difference from Chromium is that Firefox's thumb has no shadow. Not seen in any capture.

## Blockers

None.

## Should fix

**S1. No test would notice a card showing the wrong ingredients or dropping "×2".** The ingredient row (`SuggestPanel.tsx:278-291`) now tells the customer what "Use this bowl" will load, so a wrong row is the first-ranked error of my first review in a new form. It is right today on every card I compared. But Q20 (every card draws the first card's items) and Q19 (no "×n", `SuggestPanel.tsx:288`) keep unit 41/41 and e2e 5/5 green: the unit test reads only the first card, and the three test cards share one list of single portions (`SuggestPanel.test.tsx:39`, `256-258`); no e2e test reads a card's row: tests 188, 243 and 313 mock their cards with `items: []`, and tests 64 and 152 use real cards but read the builder and the status line. Fix: give the three unit cards different items, one with 2 portions, and assert each card's row; or, in e2e test 64, compare the second card's row with `answer.suggestions[1]`.

## Notes

**N1. The e2e large-text test checks cards with no ingredient rows** (`e2e/ai-suggest.spec.ts:323`, `items: []`), so the longest words on a card ("Sốt ponzu ×2", "Đậu nành Nhật") are not in it. My 40 cells with real rows found no split.

**N2. An item whose ingredient the page does not know is left off the card but still loaded** (`SuggestPanel.tsx:279-290` returns `null`). That needs the catalog to change after the page loaded; the builder then shows its own violation line and disables "Add to cart".

**N3. Under a 20 rem container the chips' and buttons' labels drop to `text-sm`** (`SuggestPanel.tsx:85`), so at 200 % text they show at 175 %. Every word fits whole, so this is the price of S4's fix; the builder's own buttons keep their size.

## The three choices

- **Stale cards removed, not marked: the right design.** A marked card can still be loaded under a pressed Vegan chip; a removed one cannot, the line says why in one sentence, and the cards come back free when the choices come back. The cost is that a one-notch slip of the slider hides them until it is undone, which the line covers.
- **The signed-out link relabelled: acceptable, not the best.** "Try the demo on the menu" is honest about where it goes, and starting a demo in place would repeat the menu's demo flow and its errors on a page whose main action is "Add to cart". The visitor still leaves the builder for the menu and must press "Try the demo" there; a later change could start the demo and come back to `/build`.
- **A fallback card drops its reason: right.** The API's fallback reason only repeated the kcal pill. The badge and the ingredient row now say what the bowl is and where it came from, and a model answer keeps its reason (captured).

## The look, plainly

It now reads as a finished screen of this product. The bowl names are in Fraunces like the menu's, each card shows its ingredients with the builder's own drawings and names, the ask is a clear brand-coloured action beside the quiet chips, and the slider is drawn in the theme's colours in both schemes. What still does not read finished: there is no dish photo (no suggestion has one, and the plan asks for none); at 390 px the chat launcher of plan PR 18 sits over the panel's chips while the page is scrolled (left by the coordinator; my 390 captures come both with it and, labelled `-launcher-hidden`, without it); and at 320 px with 200 % text the icons stack above their labels, which is legible but looks unusual.

## Not verified

- A real model answer: no model call; model answers were mocked in the browser.
- Firefox: its slider rules were read, not rendered.
- Screen-reader speech: `lang` and the status line were read from the DOM.
- CodeRabbit: it answered "Review limit reached" on this head and its check is `skipping`, so there is nothing to class.

```json
{
  "verdict": "pass with conditions",
  "commit": "d0cf834e0eed8fd97161de37aa0b1a9d10d4c44e",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test would notice every card drawing the first card's ingredients or dropping the portion count",
      "evidence": [
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 278 },
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 288 },
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.test.tsx", "line": 256 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The e2e large-text test checks cards with no ingredient rows",
      "evidence": [{ "file": "e2e/ai-suggest.spec.ts", "line": 323 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "An item the page does not know is left off the card but still loaded",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 280 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Under a 20 rem container the controls' labels drop to text-sm, so 200 % text shows at 175 %",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 85 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the fix commits change 6 of the PR's 7 files and no package, shared/ui, theme.css, api or packages path; the merge commit changes none of them; CI plan-scope passes on d0cf834"
    },
    "tests_added": {
      "result": "fail",
      "reason": "every fix has a test that turns red without it (13 of 15 mutants killed), but the new ingredient row's per-card items and portion count have none (S1)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's fix log on qa-logs (pr/85/2a020a0/fix-20261223T103601Z) holds a red and a green run for S1, N8, S2, S3, S4, the look and N3"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added line in 71403f8..2a020a0 carries a comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over the 7 fix commits: no leaks; the author's 23 fix logs hold no address, port, path or key"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "made by me on d0cf834 from npm run db:reset with no key: 700 kcal card, builder 700 kcal and 105,000 VND with the same items, admin totalKcal 700, 200 200 200 429 with the message, 0 outbound connections (strace)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "this pull request fixes no escaped bug: plan-scope's route is plan PR 20"
    }
  }
}
```

Verdict: pass with conditions

