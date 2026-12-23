# Review 6476829271 on #85

- Reviewed commit: `71403f8b82f9c0355e31a0f603f4e5273466deb2`
- Submitted: 2026-12-23T09:47:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/85#pullrequestreview-6476829271

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 71403f8b82f9c0355e31a0f603f4e5273466deb2, run in a scratch clone of that head merged with `main` (217215c; the merged tree equals the head's tree), with every `ANTHROPIC_*` variable removed from each command.

**Pass with conditions.** Every run is green at the head, the live scenario passes from `npm run db:reset` with no key and no outbound request, every card I compared loads exactly the bowl it shows, and only a press of "Show suggestions" sends a request. Four things should change on this PR: six rules the plan or the brief names are pinned by no test (among them "Use this bowl" loading the card that was pressed, and the diet chips being sent), the cards stay on screen with a stale target and diet, cards asked in English sit under `lang="vi"` with no mark, and at 200 % text the panel's own words break mid-word where the builder breaks none.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: config 99, contracts 11, domain 204, api 18 + 135, web 625 |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Database | `npm run db:reset` | exit 0 |
| Integration | `npm run test:int -w @poke-life/api` | exit 0: 32 files, 341 tests |
| Whole e2e | `npm run test:e2e` | exit 0: 25 passed |
| AI e2e ×3 | `npx playwright test e2e/ai-suggest.spec.ts --repeat-each=3` | exit 0: 9 passed |
| Guards' self-test | `node scripts/guards/guards.test.mjs` | exit 0: 94/94 |
| Exists-only guard | `node scripts/guards/no-exists-only-tests.mjs` | exit 0: 120 checked, 0 refused |
| Allure map self-test | `node --test allure/*.test.js` (in `packages/config`) | exit 0: 10/10; `apps/web/src/features/ai-suggest/` maps to `AI suggestions` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 85` | exit 0: plan PR 20, 7 changed, 1 outside, explained: `playwright.config.ts` |
| Title | `node scripts/guards/pr-title.mjs --title "feat(web): AI suggestions in the builder"` | exit 0 |
| CI on the head | `gh pr checks 85` | 23 pass: CodeRabbit, agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; `review-verdict` skipping (no QA review yet) |
| Merge result | `git merge-tree --write-tree origin/main 71403f8` | `8e0dfc3…`, equal to the head's tree |
| Secrets | `gitleaks git . --log-opts="217215c..71403f8"` | exit 0: 4 commits, no leaks; only `.env.example` tracked |
| Comments | added lines matched against `//`, `/*`, `{/*`, `<!--`, `#` | none |
| Paths | `git diff --name-only 217215c...71403f8` | the 7 files of the body; nothing under `apps/api/**`, `packages/**`, `theme.css`, `shared/ui`, a lint config or a `package*.json` |

### The live scenario, from `npm run db:reset`, no key

The API ran under `strace -f -e trace=connect,sendto,sendmsg` for the whole session, and logged `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`. The browser started a demo through "Try the demo".

| Condition | Expected | Seen | Pass |
| --- | --- | --- | --- |
| First card for 700 kcal | 660–740 | 700 kcal (Salmon bowl, fallback badge) | yes |
| Builder total after "Use this bowl" | = card | 700 kcal = 700 kcal; price 105,000 ₫ = 105,000 ₫; items rice ×2, salmon ×1, ponzu ×2 = the response's | yes |
| `totalKcal` in the admin tab | 700 | 700 (`GET /admin/orders?status=PLACED` from the admin tab) | yes |
| 4th request in a minute | rate-limit message | 200, 200, 200, 429 within 0.6 s; "You have asked for suggestions too often…"; slider kept | yes |
| API outbound requests | 0 | 0: 8 connects in the scenario (61 over all my probes), every one to this checkout's Postgres on loopback; none to any other address, no DNS lookup | yes |

### Item 1 of the body's departures: `playwright.config.ts`

The diff of `playwright.config.ts:50` is its only change. With `ANTHROPIC_API_KEY=qa-dummy-not-a-real-key` in the shell (every other `ANTHROPIC_*` removed), `npx playwright test e2e/ai-suggest.spec.ts` passed 3/3, the API process that Playwright started held `ANTHROPIC_API_KEY` present and empty (read from its own environment, value not printed), and the API logged `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`. Control, with that line reverted and `e2e/header.spec.ts` (which asks for no suggestion): the API process held the dummy key, non-empty, and logged no fallback line. The file is named under `## Scope`. **Pass.**

### Item 3: the right bowl

Every card, in every diet, at 700 kcal: the card's kcal and price equal the response's, and after "Use this bowl" the builder's kcal, price, ingredients and portions equal the card's and the response's.

| Diet | Cards | Each card: kcal, price, items equal in builder | Diet held by the items |
| --- | --- | --- | --- |
| none | 3 (Salmon; Shrimp & Tofu; Tuna) | yes, yes, yes | yes |
| vegetarian | 1 (Tofu) | yes | yes |
| vegan | 1 (Tofu) | yes | yes |
| no seafood | 1 (Teriyaki chicken & Tofu) | yes | yes |

A mocked answer whose numbers disagree with its items (999 kcal, 1,000 ₫ for rice ×2, salmon, ponzu ×2): the card shows 999 kcal and 1,000 ₫, and "Use this bowl" loads the items, so the builder shows 700 kcal and 105,000 ₫. That is the plan's rule (the card's numbers come from the response; the server computes them with `quoteBowl`). An item the catalog lacks, or portions over the maximum, load into the builder with its own violation lines and "Add to cart" disabled.

### Item 4: requests to `/ai/bowl-suggestions`

| Case | Requests |
| --- | --- |
| `/build` loads signed in; reload | 0; 0 |
| Panel opens; closes and reopens | 0; 0 |
| Slider: 24 arrow presses, Home, End, Page Up, Page Down; mouse drag | 0; 0 |
| Each chip on, then off | 0 |
| Language EN, VI, EN with cards shown | 0 |
| Theme light, dark, light | 0 |
| Sign out; sign in again (a new demo; registration is off here) and open `/build` | 0; 0 |
| "Use this bowl" | 0 |
| "Show suggestions" pressed once | 1 |
| Double-click | 1 |
| Clicked twice more, Enter pressed 3 times, Enter held 1.5 s, while a 3 s answer is pending | 1; 1; 1 |
| A 429 comes back (watched 10 s) | 1, no retry |
| A 500 comes back (10 s) | 1, no retry |
| The network drops (10 s) | 1, no retry |
| A malformed 200 | 1 |
| Two `click()` calls in one JavaScript task (a script only; no user can do this) | 2 |

### Item 5: each state

| State | Shown | Announced (one `role="status"`, recorded with a `MutationObserver`) |
| --- | --- | --- |
| Closed | title, intro, toggle (`aria-expanded="false"`) | nothing |
| Loading | "Finding bowls…"; "Show suggestions" gets `aria-disabled` and a second press sends nothing | "Finding bowls…" once |
| With cards | count line, cards with the neutral badge on a fallback answer; a mocked `source: "model"` answer has no badge | "Suggestions for 700 kcal: 3" once |
| Empty answer | "No bowl on the menu fits 600 kcal with this diet right now…", no list, no error style | once |
| Rate limit | the message with an info icon, slider and chips kept, earlier cards removed | once |
| Error (500, network, malformed) | "Something went wrong. Try again." in `danger` | once |
| Signed out | title, sentence, "Sign in" and "Try the demo" as quiet links, no form | static text |

A slow answer that arrives after the panel was closed fills the status line inside the hidden body, so it is not announced; reopening shows the cards and says nothing. One that arrives after the customer moved to `/orders` is dropped with no page error; back on `/build` the panel starts empty.

### Item 6: reach and reading

- Keyboard: Tab reaches the toggle, the slider, the three chips, "Show suggestions" and each "Use this bowl". Arrow keys move the slider by 25, Page Up and Page Down by 100, Home to 300 and End to 1,200 (`aria-valuetext` "300 kcal", "1,200 kcal"). After "Use this bowl" focus stays on the pressed button.
- Focus ring on every panel control, by Tab, at 390 px: `3px solid`, offset 3 px; `focus` on `surface-muted` 5.74:1 (light) and 7.19:1 (dark), on a card 6.84:1 and 7.99:1.
- Targets: 204 control boxes in the 36 captures at 390 px, none under 44 × 44.
- Text contrast, every visible text node of the panel in 72 captures (9 states × 1440/390 × light/dark × EN/VI), composited over its real background: lowest 5.49:1 (the error line, light). The fallback badge sits on `surface-muted` in both schemes. The only lower figure is "Show suggestions" while loading (4.30:1), which is `aria-disabled` and exempt by §7.4.3.
- Large text, the four corners in each language (320 and 390 px at 100 and 200 %), with three cards: 0 px sideways in all 8. See S4 for what does happen.
- Captures of every state are kept for the coordinator.

### Item 7: nothing else changed

Only `BowlBuilderPage.tsx` renders `SuggestPanel` (`git grep`). The builder's own unit tests and every e2e spec pass, and in every state capture the panel has no `bg-brand` control. The 19 strings exist in both files, and every `vi.json` value is Vietnamese.

### Break it on purpose

Each change made alone in the clone, then `npx vitest run src/features/ai-suggest src/features/bowl-builder` (in `apps/web`) and, where marked, `npm run build -w @poke-life/web` and `npx playwright test e2e/ai-suggest.spec.ts`; reverted with `git checkout` after each.

| # | Change | Unit | e2e | Result |
| --- | --- | --- | --- | --- |
| Q1 | card kcal computed from the target, not the response (`SuggestPanel.tsx`) | red: × shows a card’s kcal and price from the response, not from its items or the target | red: ✘  3 [chromium] › e2e/ai-suggest.spec.ts:129:5 › AI bowl suggestions in the builder › an empty answer says that no bowl  | killed |
| Q2 | "Use this bowl" loads the first card whatever was pressed (`SuggestPanel.tsx`) | green | green | **survived** |
| Q3 | card price shows the kcal number (`SuggestPanel.tsx`) | red: × shows a card’s kcal and price from the response, not from its items or the target | not run | killed |
| Q4 | the diet chips are not sent (`SuggestPanel.tsx`) | green | green | **survived** |
| Q5 | the locale is not sent (always en) (`SuggestPanel.tsx`) | green | green | **survived** |
| Q6 | the double-press guard is removed (`SuggestPanel.tsx`) | green | green | **survived** |
| Q7 | a language switch asks again by itself (`SuggestPanel.tsx`) | green | green | **survived** |
| Q8 | a network failure is retried once (`SuggestPanel.tsx`) | green | green | **survived** |
| Q9 | the target is not sent (always 600) (`SuggestPanel.tsx`) | not run | red: ✘  1 [chromium] › e2e/ai-suggest.spec.ts:36:5 › AI bowl suggestions in the builder › by keyboard alone, 700 kcal gives f | killed |
| Q10 | the builder never says it is building (no replace warning) (`BowlBuilderPage.tsx`) | green | red: ✘  1 [chromium] › e2e/ai-suggest.spec.ts:36:5 › AI bowl suggestions in the builder › by keyboard alone, 700 kcal gives f | killed |
| Q11 | "Use this bowl" appends to the bowl being built (`BowlBuilderPage.tsx`) | green | red: ✘  1 [chromium] › e2e/ai-suggest.spec.ts:36:5 › AI bowl suggestions in the builder › by keyboard alone, 700 kcal gives f | killed |
| Q12 | "Use this bowl" loads every portion as 1 (`BowlBuilderPage.tsx`) | green | red: ✘  1 [chromium] › e2e/ai-suggest.spec.ts:36:5 › AI bowl suggestions in the builder › by keyboard alone, 700 kcal gives f | killed |
| Q13 | cards stay on screen while the panel is closed (`SuggestPanel.tsx`) | green | green | **survived** |
| Q14 | the fallback badge styled as an error (`SuggestPanel.tsx`) | red: × badges every card of a fallback answer with the kitchen’s rules, as a neutral badge, and a model answer with none | not run | killed |
| Q15 | slider minimum 325 (`SuggestPanel.tsx`) | red: × moves the kcal slider in steps of 25 from 300 to 1,200 and names its value in kcal | not run | killed |
| Q16 | aria-describedby dropped from "Use this bowl" (`SuggestPanel.tsx`) | red: × warns that “Use this bowl” replaces a bowl being built, and names the bowl on each button | green | killed |
| Q17 | the empty answer shown as an error (`SuggestPanel.tsx`) | red: × says plainly that no bowl fits when the answer is empty: no list, no error | not run | killed |
| Q18 | signed-out visitors see nothing (`SuggestPanel.tsx`) | green | red: ✘  3 [chromium] › e2e/ai-suggest.spec.ts:129:5 › AI bowl suggestions in the builder › an empty answer says that no bowl  | killed |

11 killed, 7 survived (Q2, Q4, Q5, Q6, Q7, Q8, Q13).

One break per CI job the PR touches:

| Job | Break | Command | Exit | The line that shows it |
| --- | --- | --- | --- | --- |
| lint | an unused variable in the panel | `npm run lint -w @poke-life/web` | 1 | 30:7  error  'unusedQa' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| lint (e2e ESLint step) | an unused variable in the e2e spec | `npx eslint --config e2e/eslint.config.mjs --max-warnings 0 e2e playwright.config.ts` | 1 | 5:7  error  'unusedQa' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| typecheck | a string where a number goes | `npm run typecheck -w @poke-life/web` | 2 | src/features/ai-suggest/SuggestPanel.tsx(29,7): error TS2322: Type 'string' is not assignable to type 'number'. |
| build | an import of a missing module | `npm run build -w @poke-life/web` | 1 | [UNRESOLVED_IMPORT] Could not resolve './missing-qa.js' in src/features/ai-suggest/SuggestPanel.tsx |
| unit | Q1 above | `npx vitest run src/features/ai-suggest src/features/bowl-builder` | 1 | × shows a card’s kcal and price from the response, not from its items or the target |
| e2e | Q9 above | `npx playwright test e2e/ai-suggest.spec.ts` | 1 | ✘  1 [chromium] › e2e/ai-suggest.spec.ts:36:5 › AI bowl suggestions in the builder › by keyboard alone, 700 kcal gives fallback bowls of 660 |

No test reads its expected value from the code under test: the unit tests compare with literals or with `BowlBuilder`'s own render of the loaded selection.

## Blockers

None.

## Should fix

**S1. Rules the plan or the brief names are pinned by no test** (the mutant table above). Each change below kept `npx vitest run src/features/ai-suggest src/features/bowl-builder` (37/37) and `npx playwright test e2e/ai-suggest.spec.ts` (3/3) green:

- Q2, "Use this bowl" loads the first card whatever was pressed (`SuggestPanel.tsx:234`). The plan's unit rule is "loading the bowl into the builder gives the same total", and the brief ranks a wrong bowl first. The three unit cards share one set of items (`SuggestPanel.test.tsx:19-43`), the load test drives `draftReducer` directly instead of the panel (`SuggestPanel.test.tsx:96-109`), and the e2e presses only `.first()` (`e2e/ai-suggest.spec.ts:70-78`).
- Q4, the diet chips are never sent, and Q5, the locale is never sent (`SuggestPanel.tsx:278`). Nothing checks the request the panel builds: the unit test calls `ask` with its own request, and the e2e never reads the body. A customer who presses Vegan would get bowls with fish.
- Q6, the double-press guard removed (`SuggestPanel.tsx:276`); Q7, a language switch asks again by itself; Q8, a network failure is retried. The brief's second-worst error is a call nobody asked for, and no test double-presses, switches language with cards shown, or drops the network. (I checked the code as it is: each of these sends nothing extra today, item 4.)
- Q13, the cards stay on screen with the panel closed (`SuggestPanel.tsx:201`): minor.

The code is right today; these are rules a later change can break with CI green. Fix: in the e2e, press the second card and compare the builder with that card's response item by item; read the request body in test 2 (`{"targetKcal":800,"diet":["vegan"],"locale":"en"}`); and count requests over a double click, a language switch with cards shown, and a `route.abort()`. A unit test of `SuggestPanelView` cannot press a button, so these belong in the e2e or in a test that renders with a DOM.

**S2. The cards stay on screen after the target or a diet changes, under the old answer** (CodeRabbit's inline comment on line 274, confirmed). `SuggestPanel.tsx:271-274`: `onTarget` and `onDiet` change the controls and leave `answer`. I asked for 700 kcal with no diet, then pressed Vegan and moved the slider to 450: the three cards stayed, the status line still said "Suggestions for 700 kcal: 3", Vegan showed pressed, and "Use this bowl" on the first card loaded rice ×2, salmon, ponzu ×2. The card's own numbers are right, but nothing says the cards ignore the pressed chip, and a model-named card need not name its fish. Fix: clear `answer` (no request) when the target or a diet changes, as CodeRabbit's diff does, or name the asked diet next to the asked target in the status line.

**S3. Cards asked in English stay English under `lang="vi"`, with no mark and no word to the customer** (the body's departure 3). After EN, VI with cards shown: the names ("Salmon bowl") and reasons ("700 kcal, for a 700 kcal target.") stay English under Vietnamese labels, and the nearest `lang` is the page's `vi`, so a screen reader reads English with Vietnamese rules (WCAG 2.2 SC 3.1.2, Language of Parts). Not asking again is the right trade, since each ask costs one of three a minute, but the customer is not told. Fix: keep the asked `locale` in `Answer` and put `lang={answer.locale}` on the cards' list (`SuggestPanel.tsx:202`), and add a line such as "These suggestions are in English. Ask again for Vietnamese." (or clear them on a switch, without a request).

**S4. At 200 % text the panel breaks its own words; the builder breaks none** (the body's departure 5). I counted every word split across two lines in the four corners in each language, with three cards shown:

| Cell | Panel | Builder |
| --- | --- | --- |
| 320 px, 200 %, EN | Vegetarian, Vegan, seafood (chips), suggestions (submit), Suggestions (status), kcal (pill) | none |
| 320 px, 200 %, VI | Chay, Thuần, chay, Không, sản (chips), kcal (pill) | none |
| 390 px, 200 %, EN | Vegetarian, suggestions | none |
| the five other cells | none | none |

The chips read "Ve / ge / tar / ian", "No / se / afo / od" and "Kh / ôn / g hải sả / n", and at 320 px, 200 %, EN the toggle sticks 28 px out past the panel's right edge (no page scroll). The body names only the kcal pill. The cause is `wrap-anywhere` on the form (`SuggestPanel.tsx:133`) inside a panel padded `p-5` (40 px at 200 %, line 118) around quiet buttons with their own padding and icon, which leaves a chip's label a column two or three letters wide (see the capture). Every word is still there in order, nothing needs sideways scrolling and every control works, so I rank it Should fix rather than Blocker. Fix: less panel padding below `sm`, labels that wrap only at spaces (`wrap-break-word`), and the kcal pill on its own row.

## Notes

**N1. CodeRabbit's "Technical debt is declared" check failed in its review.** Design §9.4 says that with no key "the UI shows an 'offline suggestions' badge"; this PR shows "Chosen by our kitchen’s rules" on every fallback answer (no key, the cap reached, a failed model call). The PR's wording is the truer one, but the body does not name the departure (`SuggestPanel.tsx:213-217`, `en.json:307`). Name it in the body or change §9.4. CodeRabbit's status on the head still reads pass.

**N2. CodeRabbit's "keep suggestion results in TanStack Query"**: I disagree that it is needed. The answer is the result of one press, not server state to cache or refetch, and a mutation would need `retry: 0` to keep today's no-retry rule. Taste.

**N3. The signed-out "Try the demo" is a link to `/`** (`SuggestPanel.tsx:298`). It takes the visitor to the menu, where they must press "Try the demo" again; the label promises the action. Start the demo in place, or label the link for where it goes.

**N4. The cards are plainer than the builder's.** No drawing, the name in the text font at weight 400 (an `h3`, which `theme.css:288-289` leaves out of Fraunces, where §7.4.4 puts product names in Fraunces 600), and a fallback reason that repeats the kcal pill ("700 kcal, for a 700 kcal target."). A row of the items' `IngredientDrawing`s would match the builder and show what "Use this bowl" will load before the press.

**N5. "Show suggestions" looks like a fourth diet chip** (`SuggestPanel.tsx:184-191`). It is findable and clearly a button in both schemes (a quiet pill, border `line-strong` on `surface-muted` at 3.20:1 light and 3.67:1 dark, §7.4.3), and "Add to cart" stays the one solid action. But it has the same shape and border as the three toggles above it and no icon; an arrow icon would set the action apart without a solid fill.

**N6. The replace warning is there before the press, and the replaced bowl is gone for good** (the body's departure 4). The line shows above the cards whenever a bowl is being built, and each "Use this bowl" names it with `aria-describedby`, so a screen reader hears it with the button (it is not a live announcement, and needs none). At 390 px it sits about 700 px above the third card's button, and there is no undo: the builder's state is page memory. "Start from" on `main` replaces a bowl with no warning at all, so this is no worse than the builder already is.

**N7. The slider's unfilled track is Chromium's grey** (`SuggestPanel.tsx:152`, a native `range` with `accent-brand`): §7.4.1 rules out neutral grey. The thumb and the filled part are `brand` and meet 3:1 on the panel.

**N8. The double-press guard reads `answer` from the render's closure** (`SuggestPanel.tsx:276`): two `click()` calls in one JavaScript task send two requests. No person can do that, since each press is its own task, and every real double press I tried sent one. A ref would close it.

**N9. An answer that arrives while the panel is closed is never announced** (`SuggestPanel.tsx:131` and `193`: the status line is inside the hidden body), and reopening says nothing; the cards are simply there.

## The coordinator's two observations

- **No dish photo on the cards.** A suggestion is not a catalog product, so there is no photo to show, and the plan does not ask for one. The cards are tidy beside the builder's, but plainer: the builder's cards lead with a drawing, while these lead with a name in the text font (N4). They look finished, not polished.
- **The chat launcher over the builder at 390 px, Vietnamese.** It is plan PR 18's, not this PR's: on `main` (217215c) the launcher has the same box (209 × 44 at x 165) and the same overlap. It covers at most 47 × 43 px (23 %) of the top-left "Start from" chip ("Cá hồi truyền thống", 196 × 44) while the page is scrolled 428 to 512 px, and passes over 21 controls on `main` (22 here: this PR's toggle, 54 % at 860 to 944 px), each only inside an 84 px scroll window. It covers no control for good: scrolling on uncovers it, and in a Tab walk through the whole builder no focused control was under it, on `main` or here.

## Not verified

- A real model answer: I made no model call, so `source: "model"` was seen only as a mocked response.
- Screen-reader speech: announcements were recorded from the DOM, not heard.
- Real phones: Chromium at 320, 390 and 1440 px only; the slider's touch drag was not tried.
- `npm audit --omit=dev` and `npm install --package-lock-only` were not run (they reach the registry); no package file changed, and CI's `audit` job passed on the head.

```json
{
  "verdict": "pass with conditions",
  "commit": "71403f8b82f9c0355e31a0f603f4e5273466deb2",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test pins loading the pressed card, sending the diet and locale, the double-press guard, no re-ask on a language switch, or no retry on a network failure",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 234
        },
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 278
        },
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.test.tsx",
          "line": 39
        },
        {
          "file": "e2e/ai-suggest.spec.ts",
          "line": 70
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Cards stay on screen after the target or a diet changes; with Vegan pressed the old salmon card still loads",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 271
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Cards asked in English stay English under lang=vi, with no lang mark and no word to the customer",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 202
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "At 200 % text the panel breaks its own words mid-word (chips, submit, status, kcal) at 320 px and 390 px; the builder breaks none",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 133
        },
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 118
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The fallback badge's wording departs from design 9.4's offline-suggestions badge without a line in the body (CodeRabbit's failed debt check)",
      "evidence": [
        {
          "file": "apps/web/src/shared/i18n/locales/en.json",
          "line": 307
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "CodeRabbit's TanStack Query suggestion is taste: the answer is one press's result, not cached server state",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 260
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The signed-out Try the demo is a link to the menu, not the action its label promises",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 298
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Cards are plainer than the builder's: no drawing, names in the text font at 400, a reason that repeats the kcal pill",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 212
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Show suggestions has the same quiet pill as the diet toggles and no icon",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 184
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "The replace warning is shown and described before the press, but the replaced bowl has no undo",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 194
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The native slider's unfilled track is Chromium's neutral grey",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 152
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "The double-press guard reads a render closure: two click() calls in one task send two requests (no person can)",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 276
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "An answer that arrives while the panel is closed is never announced",
      "evidence": [
        {
          "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx",
          "line": 193
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "7 files: 6 in plan PR 20's paths and playwright.config.ts, named under ## Scope with its reason; plan-scope exit 0; nothing under apps/api, packages, theme.css, shared/ui, a lint config or a package file"
    },
    "tests_added": {
      "result": "fail",
      "reason": "16 unit and 3 e2e tests cover the states, the card's numbers and the load, but loading the pressed card, the diet and locale sent, and the no-extra-call rules fail no test when broken (S1)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's 04-unit-mutants.json and 05-e2e-mutants.json (qa-logs pr/85/7e9c797/build-20261223T083014Z) name each of the 16 unit and 3 e2e tests red under a mutant, then green"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added line in the 7 files carries a comment in TS, TSX, JSX or JSON"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over the 4 commits: no leaks; only .env.example tracked; the author's 29 saved logs hold no address, port, path or key"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "made by me from npm run db:reset with no key: first card 700 kcal, builder 700 kcal and 105,000 VND with the same items, admin totalKcal 700, 200 200 200 429 with the message, 0 outbound requests from the API (strace)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: plan PR 20"
    }
  }
}
```

Verdict: pass with conditions

