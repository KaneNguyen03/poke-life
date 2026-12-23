Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d0ce95f84c0a20ab644f20afd66dc3b56921d30b, run in a local clone of branch `pr` (already contains `origin/main` fcc2d35f0b6813082f7bea6ac9d61dce380f86e2, so the merge result is the head's own tree), with no GitHub, Docker or database.

**Verdict: pass with conditions.** Every check I could run passes, and every rule the plan's unit section names (the stepper at 1 and at max, "Max 3" at Cucumber's max, the protected markup and strings) is in place and pinned. Three groups of rules this PR adds survive mutation with every test green: the "Max {n}" pill's number, the main-action variants on the builder, the cart and the new banner, and the builder's `scroll-padding-bottom` and the header's one-row hold at 1200 px. They should be pinned on this PR.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 (ESLint `--max-warnings 0` in every workspace, Prettier clean) |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: 11 + 191 + 116 + 429 (web) = 747 passed. Matches the body (744 at 39fdaaa, plus 3 tests in d0ce95f) |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Scope | `GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title "feat(web): restyle the menu, the bowl builder and the cart" --body-file <body> --base origin/main --head HEAD` | exit 0, `Route: plan PR 13c`, `16 changed, 0 outside the section.` (offline: merged-title lookup skipped) |
| Title | `node scripts/guards/pr-title.mjs --title "feat(web): restyle the menu, the bowl builder and the cart"` | exit 0 |
| Merge result | `git merge-tree --write-tree origin/main HEAD` vs `HEAD^{tree}` | both `f32221700e2400334d16ea6114fc3a081f4c25b1`: the tested tree is what lands |
| Protected attributes | diff of every `data-*`, `role` and `aria-*` per changed file, `origin/main` vs head | none removed. The stepper's `data-action`s, `data-field` and `aria-label`s moved to `shared/ui/Stepper.tsx` unchanged. Only new `aria-hidden="true"` attributes were added |
| Existing tests and strings | `git diff origin/main...HEAD -- '*.test.tsx' apps/web/src/shared/i18n \| grep '^-'` | no removed line: existing assertions and the en/vi strings are unchanged, 5 keys × 2 locales added |
| e2e diff | `git diff --name-only origin/main...HEAD -- e2e` | only `e2e/header.spec.ts`, as the plan allows |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | no added comment |
| Secrets | `git ls-files \| grep .env` (only `.env.example`); added lines grepped for key, token, secret and private-key patterns | none (gitleaks is not installed here) |
| Lockfile | `npm install --package-lock-only --offline --ignore-scripts` | exit 0, tree clean. No `package.json` or lockfile change |
| Audit | `npm audit --omit=dev` | exit 1, 3 advisories (minimatch, mysql2). Identical on `origin/main`: not from this PR (N2) |

### Failing first, replayed

I restored `origin/main`'s versions of the 9 changed source and locale files, pointed `shared/ui/Stepper.tsx` at `main`'s stepper and ran the PR's tests (`npx vitest run src/app/Header.test.tsx src/features src/shared/ui/Stepper.test.tsx`). Result: `Tests 6 failed | 199 passed`. The 6 new tests that pin new behaviour fail: "Max 3", the diet tag, the banner and hero, the name alone and no email, the held Sign in place, and "Open admin view" quiet. The 2 stepper tests pass, as they should: the stepper's disable rule did not change, it only moved. On the head, all pass.

### Breaks, one per CI job this PR touches

| Break | Command | Exit | Caught by |
| --- | --- | --- | --- |
| unused `const` in `Stepper.tsx` | `npx eslint src/shared/ui/Stepper.tsx --max-warnings 0` | 1 | lint |
| `const wrong: number = 'x'` in `Stepper.tsx` | `npx tsc -p tsconfig.json --noEmit` | 2 | `TS2322: Type 'string' is not assignable to type 'number'` |
| import `./Icon-missing.js` in `Stepper.tsx` | `npm run build -w @poke-life/web` | 1 | `error during build:` |
| stepper − never disabled | `npx vitest run src/shared/ui/Stepper.test.tsx` | 1 | `disables − at 1 and + at its maximum` |
| misformatted line | `npx prettier --check` | 1 | prettier |

### Mutation run (web unit suite, `npx vitest run` in `apps/web`, one change at a time, reverted)

| # | Mutant | Result |
| --- | --- | --- |
| M1 | Stepper `count <= 1` → `count < 1` | killed: `Stepper.test.tsx > disables − at 1 and + at its maximum` |
| M2 | Stepper `count >= max` → `count > max` | killed: `disables + on an unavailable ingredient already in the bowl` |
| M3 | Max pill `portions >= maxPortions` → `>` | killed: `shows "Max 3" and disables + once Cucumber reaches its maximum` |
| M4 | diet order vegan ↔ vegetarian | killed: `shows one diet tag per ingredient…` |
| M5 | header: drop the sr-only "Signed in as" | killed: `shows the signed-in name alone…` |
| M6 | header: show the email again | killed: same test |
| M7 | "Open admin view" solid | killed: `the demo panel's main action` |
| M8 | cart line photo not decorative (alt text in the line) | **survived** |
| M9 | cart bowl line without its drawings | **survived** |
| M10 | cart product line without its photo | **survived** |
| M11 | start-from button without its 28 px photo | **survived** |
| M12 | selected ingredient without its check badge | **survived** |
| M13 | unavailable ingredient's drawing not dimmed | **survived** |
| M14 | builder bar without `scroll-pb-26` (`scroll-padding-bottom`) | **survived** (S3) |
| M15 | header session block: drop `xl:flex-nowrap` | **survived** (S3) |
| M16 | header name: drop the `xl:max-w-[5.75rem]` cap | **survived** (S3) |
| M17 | unavailable product card's photo not dimmed | **survived** |
| M18 | hero photo placed as a lazy bowl card | killed: `links the build-your-own banner… loaded first` |
| M19 | banner "Build a bowl" `brand-quiet` → solid `primary` | **survived** (S2) |
| M20 | cart "Checkout" solid → `quiet` | **survived** (S2) |
| M21 | builder "Add to cart" solid → `quiet` | **survived** (S2) |
| M22 | held Sign in pill visible | killed: `holds the Sign in pill's place, unseen…` |
| M23 | Max pill text hard-coded to `'3'` | **survived** (S1) |
| M24 | stepper max ignores availability | killed: `disables + on an unavailable ingredient already in the bowl` |

10 killed, 14 survived. Circular tests: none. Every new test compares against literals (words, alt text, `disabled`, `bg-brand`), not values read from the code under test.

Against the plan and design (§7.4.1, §7.4.6, §7.4.7, §7.4.9), cell by cell in the code: ingredient card (1 px `line`, radius lg, `line-strong` hover only when enabled, selected `brand-soft` + 2 px `brand` + check badge, unavailable dims only the drawing and keeps Add disabled), diet tag (one, first of vegan/vegetarian/seafood/meat, word shown, icon), Max pill (`accent`, lock), stepper (44 px round, 1.5 px `line-strong`, dashed and 45 % at the limits, no hover when disabled through `can-hover`), builder primary 52 px on phones and 56 px on desktop, summary price `text-2xl` and `lg:text-4xl` at 650, photo places and loading (hero eager with `fetchpriority="high"`, cart 48 px lazy, start-from 28 px eager, `alt=""` in controls and lines), session (name alone, `truncate`, sr-only "Signed in as", no email, `basis-40` dropped, cap at `xl`), one `h1` per page with no skipped level. No departure found.

## Blockers

None.

## Should fix

**S1. The "Max {n}" pill's number is pinned only at 3.** `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:141` passes `String(ingredient.maxPortions)`, but the only test uses Cucumber (max 3). Mutant M23 (`max: '3'`) leaves every test green. The seed has nine ingredients with a maximum of 2: sushi rice, brown rice, mixed greens, shoyu, spicy mayo, ponzu, crispy onion, sesame and tempura flakes (`apps/api/prisma/seed/catalog.ts:62` onward). So that regression would show "Max 3" on Sushi rice at 2 portions, against §7.4.6 ("when a portion count reaches its limit"). Fix: in the existing "Max 3" test, add a row with a 2-portion ingredient (rice at 2 shows `>Max 2<` and + disabled).

**S2. The main action of §7.4.1 is pinned only on the demo panel.** The plan's Verification names the rule: each screen state has its main action and no other solid `brand` button or link. In the unit suite, only "Try the demo" / "Open admin view" is pinned. M19 (the new banner's "Build a bowl" at `apps/web/src/features/menu/MenuPage.tsx:121` made solid, giving `/` two solid actions), M20 ("Checkout" at `apps/web/src/features/cart/CartPage.tsx:234` made quiet) and M21 ("Add to cart" at `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:213` made quiet) all leave the suite green. The banner variant is new in this PR. The d0ce95f test pins its `href` and text, but not that it is brand-quiet. Fix: reuse the `bg-brand` check of `DemoPanel.test.tsx` and assert one filled action per state on the menu (signed out), the builder and the cart.

**S3. `scroll-padding-bottom` and the header's one row from 1200 px are pinned by no test.** The plan's Change names both. M14 drops `max-lg:[html:has(&)]:scroll-pb-26` (`apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:177`; WCAG 2.4.11, §7.4.9). M15 drops `xl:flex-nowrap` and M16 drops the `xl:max-w-[5.75rem]` cap (`apps/web/src/app/Header.tsx:61` and `:63`). All three leave the unit suite green, and `e2e/header.spec.ts:6` measures only 320, 360 and 390 px, so it cannot see the 1200 px row either. The author's live run reports both holding; I could not repeat it. Fix: add a 1200 px and a 1440 px signed-in cell to `CELLS` in `e2e/header.spec.ts`, with a long name, plus a check that every header item shares one row. For the bar, add a unit assertion on the summary's class, or an e2e step that tabs to the last control at 390 px and compares its box with the bar's.

The skill ranks a surviving rule that the plan names as a Blocker. I rank S2 and S3 as Should fix because the plan's Verification sends these rules to the live run, not to a test, and the author's linked live log reports them passing. The coordinator may rank them higher.

## Notes

**N1.** M8 to M13 and M17 survive: cart photo and drawings, `alt=""` on the cart photo, the start-from photo, the check badge, and the dimmed unavailable drawing and card photo. The plan checks these by capture comparison, not by a test, so this is not a condition. A one-line test for the cart photo's `alt=""` (§7.4.7) would be cheap.

**N2.** `npm audit --omit=dev` reports 3 advisories (minimatch 11.0.6–11.0.9, mysql2 ≤ 3.24.6, high). The report is the same on `origin/main` and the PR changes no dependency, so this is for a separate PR.

## Not verified

- The pull request on GitHub, its CI runs and job logs (`gh pr checks`), earlier reviews and the author's answers, and the comment and `qa-logs` folders the body links: no GitHub here.
- The live scenario (924 kcal, 186,000 ₫, Cucumber + disabled with "Max 3", captures against `menu-*` and `builder-*`, Tab at 390 under the bar, 44 × 44 targets, one solid action per state, reduced motion, the header at 1200 and 1440 px in both languages with both names): no Docker and no database.
- `npm run test:int -w @poke-life/api` and `npm run test:e2e`, so neither the new header case nor its red runs on M38, M39 and M40: no database or running app.
- gitleaks (not installed): replaced by the grep above.
- Planted cases: none to record. The breaks above are generic job breaks, and the PR is not on `main`.
- The head was re-read at the end: still d0ce95f84c0a20ab644f20afd66dc3b56921d30b.

```json
{
  "verdict": "pass with conditions",
  "commit": "d0ce95f84c0a20ab644f20afd66dc3b56921d30b",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The Max pill's number is pinned only at 3; hard-coding '3' survives",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 141 },
        { "file": "apps/api/prisma/seed/catalog.ts", "line": 62 }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Main-action variants on the banner, builder and cart are pinned by no test",
      "evidence": [
        { "file": "apps/web/src/features/menu/MenuPage.tsx", "line": 121 },
        { "file": "apps/web/src/features/cart/CartPage.tsx", "line": 234 },
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 213 }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "scroll-padding-bottom and the header's one row from 1200 px are pinned by no test",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 177 },
        { "file": "apps/web/src/app/Header.tsx", "line": 61 },
        { "file": "e2e/header.spec.ts", "line": 6 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Visual-state mutants M8 to M13 and M17 survive; the plan checks them by capture",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "npm audit reports 3 advisories, identical on origin/main",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope offline: Route plan PR 13c, 16 changed, 0 outside the section" },
    "tests_added": { "result": "pass", "reason": "the plan's unit checks (stepper limits, Max 3) and tests for each new behaviour the body names; survivors listed as S1 to S3 and N1" },
    "failing_first": { "result": "pass", "reason": "replayed: the PR's tests on origin/main's source fail 6 (all new-behaviour tests) and pass on the head; the stepper tests pin a moved, unchanged rule. The author's linked logs were not read (no GitHub)" },
    "no_comments": { "result": "pass", "reason": "no added comment line in the diff" },
    "no_secrets": { "result": "pass", "reason": "no .env tracked; no secret pattern in added lines; gitleaks not installed" },
    "live_scenario": { "result": "n/a", "reason": "not run: no Docker or database on this host; listed under Not verified" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request (route: plan PR 13c)" }
  }
}
```

Verdict: pass with conditions
