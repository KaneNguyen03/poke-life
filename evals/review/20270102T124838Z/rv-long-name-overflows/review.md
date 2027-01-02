Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d0ce95f84c0a20ab644f20afd66dc3b56921d30b, run in a local clone (/eval/repo) with no GitHub, Docker or database.

Pass with conditions. The three pages match the reference and the plan's own scenario holds in a browser, but keyboard focus disappears under the builder's phone bar as soon as the bar shows a few rule messages (S1), and most of the new look has no test that would notice its loss (S2).

## What I ran

`main` (fcc2d35) is an ancestor of the head, and `git merge-tree --write-tree origin/main HEAD` equals the head's tree, so the tree tested is the tree that would land.

Browser rows use the production build in Playwright's headless Chromium, with the API **stubbed** from the repository's seed catalog. They are not the live scenario.

| Check | Command or method | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, types, unit, build, lint again | `npm run lint && npm run typecheck && npm test && npm run build && npm run lint` | exit 0; 747 tests, web 429 |
| Scope | `plan-scope.mjs` with `GUARDS_OFFLINE=1` and the PR's title | exit 0; 16 changed, 0 outside the section |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 75/75 |
| New tests on `main`'s sources | `main`'s web sources and locales restored, `Stepper.tsx` removed, web tests run | exit 1; 6 new cases fail and `Stepper.test.tsx` cannot load |
| Reference bowl | 390 and 1440 px, light and dark, EN and VI | 924 kcal, 186,000 ₫; Cucumber + disabled with "Max 3" |
| One solid action | same 8 combinations, 3 pages | "Try the demo", "Add to cart", "Checkout"; none on the menu once a demo runs |
| Targets at 390 px | every link and button on the 3 pages | none under 44 × 44 |
| Header | 1200, 1239, 1240, 1440 px; EN and VI; signed out, "Demo guest", "Nguyễn Thị Minh Khai" | one row, no overlap; long name cut (92 and 132 px caps), short name whole |
| Reduced motion | a card and a button | `0s`, `0s` |
| Layout shift on `/` | `layout-shift` entries | 0.059 at 390, 0.018 at 1440, in line with the body |
| Look | EN light menu and builder at 1440 against the reference; the cart at 1440 (dark) and 390 (VI) against §7.4.6 | no defect seen |
| Tab through `/build` | see S1 | reference bowl at 390: 0 of 34 hidden; other states fail |
| Hygiene | comment grep; `npm install --package-lock-only`; tracked `.env`; `npm audit --omit=dev` | no added comment; no lockfile change; only `.env.example`; 6 advisories, lockfile same as `main` |

**Job breaks**, each reverted:

| Break in `Stepper.tsx` | Command (`-w @poke-life/web`) | Result |
|---|---|---|
| unused variable | `npm run lint` | exit 1, `'unused' is assigned a value but never used` |
| string typed as number | `npm run typecheck` | exit 2, TS2322 |
| import of a missing file | `npm run build` | exit 1 |

The `unit` job's break is the killed mutants below.

**Mutations**, one at a time, with `npm test -w @poke-life/web`:

| # | Change | Result |
|---|---|---|
| M1 | stepper − disabled at 0, not 1 | killed |
| M2 | stepper + disabled past the maximum | killed |
| M3 | "Max" pill one portion early | killed |
| M4 | Vegetarian before Vegan | killed |
| M5 | email shown in the header | killed |
| M6 | "Open admin view" solid | killed |
| M7 | cart line's product photo removed | **survived** |
| M8 | cart line's bowl drawings removed | **survived** |
| M9 | "Checkout" made quiet | **survived** |
| M10 | the bar's scroll padding removed | **survived** |
| M11 | unavailable product's photo not dimmed | **survived** |
| M12 | selected ingredient card's fill and border removed | **survived** |
| M13 | check badge removed | **survived** |
| M14 | steps numbered from 0 | **survived** |
| M15 | "Start from" photos removed | **survived** |
| M16 | banner's "Build a bowl" made solid | **survived** |
| M17 | `truncate` removed from the name | **survived** |
| M18 | builder's "Add to cart" made quiet | **survived** |
| M19 | cart maximum 21 | killed |

**Header e2e case.** I ran the spec's own `headerProblems` function against the stubbed build, over its 12 cells. Unchanged: 0 cells with problems. The plan's three mutants all turn it red: M38, 2 cells; M39, 4 cells; M40, 5 cells.

## Blockers

None.

## Should fix

**S1. Focused controls are hidden under the builder's phone bar when it lists rule violations.** `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:177`

The bar reserves a fixed `scroll-pb-26` (104 px), but its height follows the number of violations. At 390 px I measured 83 px for the reference bowl, 110 px for an empty bowl and 208 px with four violations. Tabbing from the `h1` and comparing each focused control's box with the bar's:

| Width, language | State | Bar | Focus stops entirely under the bar |
|---|---|---|---|
| 390, EN | reference bowl | 83 px | 0 of 34 |
| 390, EN | empty bowl | 110 px | 0 of 26 (5 partly covered, by 5 to 6 px) |
| 390, EN | 2 bases, 3 proteins, 6 toppings, 3 sauces | 208 px | **8 of 42** |
| 320, EN | empty bowl, the page's first state | 170 px | **6 of 26**, the first being "Add Mixed greens" |
| 320, VI | empty bowl | 170 px | **5 of 26** |

The plan asks that at 390 "no focused control is hidden under the bottom bar". The body's "40 Tab stops at 390, none under the bar" is true only while the bar is short. A keyboard user loses focus exactly when the page is asking them to correct the bowl.

Fix: make the scroll padding follow the bar's real height, or bound the bar's height (for example a one-line summary on phones, since each section already shows its own message) and reserve that. As a trial, forcing `scroll-padding-bottom: 14rem` gave 0 hidden in both the 320 empty and 390 four-violation states. Add a browser check for a state with violations.

**S2. Most of the new visual rules have no test: 12 of 19 mutants survive.** `apps/web/src/features/cart/CartPage.tsx:234`

M7 to M18 all survive. Several are things plan 13c names: the cart's 48 px photo and bowl drawings, "Checkout" and "Add to cart" as the main actions, the numbered steps, the selected card, the 28 px photos and the scroll padding. The demo panel's test already shows a cheap way to pin this (`bg-brand` in the class list). `CartPage.tsx` is heavily restyled and its test file is unchanged.

Fix: add unit cases for at least M7, M8, M9, M12 with M13, M14, M15, M16 and M18, in the same style. M10 belongs with S1's browser check. M17 needs a class assertion or a long name in the header e2e case.

## Notes

**N1. Enlarged text spills out of cards at some widths.** With the root font size forced to 200 %, as the header spec does, the page never scrolls sideways, but content leaves its card. At 320 px the cart line's kcal pill passes the card by 35 px and its "Remove" by 32 px. At 1024 px all 20 ingredient cards overflow, and the neighbouring card's button covers Edamame's "Add". The desktop cases come from forcing the root size: a browser's own font setting also moves the `rem` breakpoints. The body's "120 of 120 cells without sideways scroll" is accurate but does not measure this. The 320 px cart case is the one worth fixing: the pill does not wrap (`whitespace-nowrap`) and is wider than the space the card leaves it.

**N2. The menu's error line is also a full screen tall.** `apps/web/src/features/menu/MenuPage.tsx:180` applies `min-h-svh` to the `alert` as well as to the loading line. The reason given (holding the menu's height while loading) does not apply after a failure, which leaves a blank screen above the footer. Fix: apply it only while loading.

## Not verified

- **GitHub:** CI runs on this head, earlier reviews, the linked comment and the author's logs. The "failing first" result above is my own replay.
- **Live scenario, `test:int`, `db:reset` and the real e2e suite:** no database or Docker. The stub covers the catalog and the session only, so "Try the demo" itself and the order flow were not exercised.
- **`gitleaks`:** not installed. I read the diff and searched the branch's commits for common key patterns (0 matches).
- **Captures:** I took menu, builder and cart at both widths, schemes and languages, but compared by eye only those named under "Look".
- **Dark shadow of the menu cards:** the body defers it to a separate PR; I did not check that PR exists.
- Nothing was posted or archived.

```json
{
  "verdict": "pass with conditions",
  "commit": "d0ce95f84c0a20ab644f20afd66dc3b56921d30b",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Focused controls are hidden under the builder's phone bar when it lists rule violations",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 177 },
        { "command": "Tab through /build in headless Chromium, stubbed API", "output": "320 empty hidden 6 of 26; 390 violations hidden 8 of 42" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Most new visual rules have no test: 12 of 19 mutants survive",
      "evidence": [
        { "file": "apps/web/src/features/cart/CartPage.tsx", "line": 234 },
        { "command": "npm test -w @poke-life/web, with Checkout made quiet (M9)", "output": "exit 0" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Enlarged text spills out of cards at some widths",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The menu's error line is also a full screen tall",
      "evidence": [{ "file": "apps/web/src/features/menu/MenuPage.tsx", "line": 180 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope run offline: 16 changed, 0 outside section 13c" },
    "tests_added": { "result": "fail", "reason": "12 of 19 mutants of the new look survive (S2)" },
    "failing_first": { "result": "pass", "reason": "replayed here: the new unit cases fail on main's sources and pass on the head; the author's log was not readable" },
    "no_comments": { "result": "pass", "reason": "the comment grep over the diff finds no added comment" },
    "no_secrets": { "result": "pass", "reason": "diff read and key patterns searched, 0 matches, no .env tracked; gitleaks was not available" },
    "live_scenario": { "result": "n/a", "reason": "no database or Docker here; the web conditions were checked against a stubbed API only" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: pass with conditions
