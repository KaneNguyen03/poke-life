# Review 6292449128 on #56

- Reviewed commit: `349370d98b9b3a783ae3157834c3c3efebe32214`
- Submitted: 2026-12-11T03:33:20Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/56#pullrequestreview-6292449128

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 349370d98b9b3a783ae3157834c3c3efebe32214, run in a fresh scratch clone on the shared build host (the head already holds `main` `baf498b`: the merge is a fast-forward, tree `4182211`).

**Pass with conditions.** B1 is closed. My own probes from the first review read "none" in all 64 rows, the header wraps cleanly from 320 to 1600 px, and every plan check passes. S1 to S4 and N1 are fixed and proven by the mutants that survived last time. Two test gaps remain, both cheap to close on this PR:

- the new e2e case passes while B1-type overlaps are back (S1);
- the `@font-face` check lets the Latin and Vietnamese `unicode-range` be swapped (S2).

Logs: [review logs on `qa-logs`](https://github.com/KaneNguyen03/poke-life/tree/a73e7c69ec3201e63ea09c90db5722b7ed073618/pr/56/349370d/review-20261211T030157Z) (`logs/` for checks, mutants and the e2e breaks; `live/` for the browser runs; `scripts/` to replay; images recorded in `not-kept.txt`).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, typecheck, unit, build, lint again | `npm run lint`, `typecheck`, `test`, `build`, `lint`, each started at a 1-minute load ≤ 6 | exit 0 each; contracts 11, domain 191, api 116, web 349 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 27 files, 267 tests, exit 0 (no seed timeout here) |
| E2E | `npm run test:e2e` | 13 passed, exit 0; CI's `e2e` job: 13 passed, no retry |
| New case, five runs | `npx playwright test e2e/header.spec.ts` ×5, each at load ≤ 6 | 5 of 5 passed (6.4 to 14.8 s) |
| Guards, scope, title | `guards.test.mjs`; `plan-scope.mjs --pr 56`; `pr-title.mjs` | 75/75; "23 changed, 1 outside the section, explained in ## Scope: e2e/header.spec.ts"; ok |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 15 commits, no leaks; no `.env` tracked |
| Merges | `git merge-tree --write-tree <m>^1 <m>^2` for `44b41aa` and `349370d` | each equals the commit's tree (no hand edits); they bring only `main`'s files, none of 13a's paths and nothing in `e2e/` |
| History | `git merge-base --is-ancestor 7a32646 HEAD` | yes, no force-push |
| Diff against `main` | `git diff --stat origin/main...HEAD` | 13a's 22 paths plus `e2e/header.spec.ts`; nothing else in `e2e/`; no package or lockfile change; 934 + 62 = 996 lines without the fonts, as the body says |
| Test files | `git diff --numstat origin/main...HEAD -- '*.test.*' e2e` | 30, 261, 25 and 63 lines added, 0 removed |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|<!--)'` | none |
| Fonts, preloads, icons | `git diff 7a32646 HEAD -- apps/web/public/fonts apps/web/index.html`; my icon script | unchanged since the first review; 17 icons identical to `drawings.svg` |
| Contrast | my `contrast.mjs` over `theme.css` | all 40 pairs in light and dark equal §7.4.3, none below its minimum |
| Tokens | my `tokens.mjs`: every `--*` of `@theme` and of the dark block against `tokens.css` | light 80 equal, dark 24 equal; the only extra is `--breakpoint-xl: 75rem` (§7.4.5's 1200 px); the only gaps are 41 light and 1 dark `--color-food-*`, which 13b adds |
| Private details | grep over the 9 new non-merge commits (diffs and messages), the body, the answer comment, the author's `pr/56/349370d/` logs | none |
| CI at the head | `gh pr checks 56` | every job pass (CodeRabbit skipping) |

**The new e2e case, broken on purpose** (`logs/spec-breaks/`). Each break: change, `npm run build -w @poke-life/web`, run the spec, restore. My grid probe then ran on the same change under the dev server: 6 widths × 6 text sizes plus 8 wide widths, en and vi, signed out and in, measuring links, buttons, the slot badge and the signed-in name. Cell counts below exclude the benign touch between the wordmark's 44 px box and the badge.

| Change | Spec | What my probe finds |
|---|---|---|
| `apps/web/src` from `7a32646` | **exit 1**: signed out, 320 `["Tự làm bát poke / en", "Tự làm bát poke / vi"]`, 360 `["Tự làm bát poke / en"]`; signed in, 320 `["Đơn hàng / en"]` | the B1 I reported |
| M38: English cart breakpoint `@max-[17.75rem]` → `@max-[10rem]` | **exit 0** | 34 cells: the cart over "Poke Life" and the slot badge in English from 110 % text |
| M39: the Vietnamese cart rule removed | **exit 0** | 14 cells: the cart over the slot badge in Vietnamese at 320, 340 and 360 px **at 100 % text** |
| M40: the nav's `flex-wrap` removed | **exit 0** | 90 cells: header items past the viewport from 150 % text |
| M41: `xl:flex-nowrap` restored | exit 0 | nothing new (fine) |

**Mutants** (23, one at a time, the whole web suite with `npx vitest run`, then reverted; `logs/mutations/`):

| # | Change | Result |
|---|---|---|
| M05, M06 | `--radius-xl` renamed; `--text-sm` 0.75rem | killed (tokens vs `tokens.css`) |
| M14 | latin 500 and 600 files swapped | killed (`@font-face` family and weight) |
| M15 | focus ring removed | killed |
| M16 | `--color-muted` in `@layer base :root` | killed |
| M17 | press scale outside the motion guard | killed |
| M18, M24 | cart `aria-live` moved to the count; `lang` removed | killed |
| M28 | `--spacing` deleted (one of the five defaults now set) | killed |
| M29 | `--font-weight-semibold` 650 | killed |
| M30 | `--radius-2xl` in `theme.css` only | killed |
| M31 | `--radius-2xl` in `tokens.css` only | killed |
| M32 | `--breakpoint-xl` 80rem | killed |
| M42 | a second `@theme { --color-muted: #8c7b6f }` | killed |
| M33 | `--color-food-salmon` → `#000000` | **survived** (N4) |
| M34 | `unicode-range` swapped between Be Vietnam Pro 400 latin and vietnamese | **survived** (S2) |
| M35 | `font-display: swap` → `block` on one face | **survived** (S2) |
| M36 | a top-level `button:focus-visible { outline: none }` after the ring rule | **survived** (N4) |
| M37 | `transition-colors` added to the nav links' classes (`Header.tsx`) | **survived** (N4) |
| M38 to M41 | the layout changes above | survive the unit tests, as expected (static markup); see the e2e table |

## Live scenario (plan PR 13a, Verification, Live)

From `npm run db:reset`, then `npm run dev`, with Playwright 1.65.1 on the cached Chromium build 1255.

| Condition | Seen | |
|---|---|---|
| `/`, `/build` signed out, `/orders` after "Try the demo", 2 widths × 2 schemes × 2 languages, one context, one demo | 24 captures; demo `POST` 201 | pass |
| Font requests | 9 files, all under `/fonts/` on the app origin; 4,547 requests, none to another origin; the licence texts served (200, `text/plain`); the two Latin preloads | pass |
| Families | `h1` Fraunces; text Be Vietnam Pro, Be Vietnam Pro Medium, Be Vietnam Pro SemiBold; en and vi; every node a custom font | pass |
| Header vs `menu-390`, `menu-1440`, `menu-390-dark-first-screen` | content: count 0, longer email; spec: `line-strong`, `--text-sm` and button line heights, 2 px bar; 390 keeps the reference's two rows; no defect | pass |
| Tab through the header; controls at 390 | skip link and every control, 390 and 1440, light and dark, signed out and in: `solid 3px` focus colour, offset 3px; smallest 44 × 44 | pass |
| Cash order | `525 kcal`; `order-placed` `data-status="PLACED"`; the order page shows Placed | pass |

**Beyond the plan:**

- **Probes from the first review:** `scripts/widths.mjs` and `scripts/threshold.mjs` read "none" in 24 of 24 and 40 of 40 rows (`live/05`, `live/06`).
- **Wider header probe** (`live/07-probe-head.txt`), 320 to 1600 px, en and vi, signed out and in:
  - no overlap, nothing past the viewport, every control at least 44 × 44 below 640 px;
  - English signed in has its own session row from 1024 to 1199 px and one row from 1200, as §7.4.6 says;
  - Vietnamese signed in keeps two rows from 1200 px (N1).
- **Keyboard order through the wrapped rows**, at 320 vi, 390 en and 1440 vi: DOM order, top to bottom, the ring on each control.
- **Must not change**, in the rendered DOM: one `banner`; one `<main id="main">`; links "Poke Life", "Build a bowl", "Orders", "Cart (0)"; `aria-live="polite"` and `aria-atomic="true"` on the cart link; `cart-count` as its only element, `data-testid` last; `current-user`; the "Language" group with `lang` and `aria-pressed`; "Sign in", "Sign out".
- **Page audits:** all 30 clean (no text below its minimum, no overflow at 390).
- **N1 of the first review:** closed. The main action is 16 px/24.8 px (1.55) and quiet buttons are 14 px/18.9 px (1.35) (`live/08-components.txt`).

## Blockers

None.

## Should fix

**S1. The new e2e case lets B1-type overlaps back in.** It measures only `a, button` (`e2e/header.spec.ts:9`), only Vietnamese (`:30`), only at 320 and 360 px (`:4`) and only at 100 % text. Three changes reopen B1-type overlaps and still exit 0 (table above):

- **M39** removes the Vietnamese cart rule. The cart then covers the slot badge at 320 to 360 px with default text, and the badge is a `span` the case does not measure.
- **M38** shrinks the English breakpoint. The cart then covers the wordmark from 110 % text, which the case never sets.
- **M40** stops the nav wrapping. The header then runs past the viewport from 150 % text.

The fix's container queries are in `rem` so that they react to text size, and nothing tests that. Fix: measure the slot badge and the signed-in name with the controls, and add English and one enlarged-text cell (for example 390 px with `document.documentElement.style.fontSize = '200%'`). Then check that M38, M39 and M40 each turn the case red.

**S2. `@font-face` is pinned only for family and weight.** Swapping the `unicode-range` of the Be Vietnam Pro 400 latin and vietnamese faces (M34) passes all 349 tests. The browser would then fetch the Latin file for "ạ", "ồ", "ữ" and the other Vietnamese letters, which that subset does not hold: the Vietnamese fallback the 13a brief names as the costliest error. `font-display: block` (M35, against §7.4.4's `swap`) passes too. `theme.test.ts` already reads `tokens.css`, whose ten `@font-face` rules equal these apart from the `fonts/` prefix. Fix: compare each `@font-face` block with the reference's, after mapping `fonts/` to `/fonts/` (`apps/web/src/app/theme.test.ts:202`).

## Notes

**N1.** Signed in, the Vietnamese header keeps two rows at every width from 1200 to 1600 px: the session row is right-aligned under row 1, header 129 px (`live/07-probe-head.txt`, `live/shots/header-signed-in-vi-1440.png`). §7.4.6 says "one row from 1200 px". The row cannot hold the Vietnamese labels and a demo email inside the 77.5rem page width, and the wrap is clean: no overlap, 44 px targets, focus ring. The body declares it. It needs Kane's decision: amend §7.4.6 for Vietnamese, or shorten the session block. It is not a defect a user hits. `apps/web/src/app/Header.tsx:54`.

**N2.** At 320 px with 200 % text in Vietnamese, the cart pill ends at x 330, so its count bubble is cut by 10 px, signed out and in. On `main` the same cell runs 116 px past (`live/13-detail-200-main.txt`): an improvement, not a regression. The author's "nothing in the header past the viewport" misses this one cell. `Header.tsx:92`.

**N3.** The menu's cards (13c's page) scroll sideways with large text on narrow phones. With the head's web code the page is 341 px wide at 175 % and 383 px at 200 %, from 320 to 375 px. With `main`'s, under the same probe, English signed out is 350 px, at 320 and 340 px at 200 % only (`live/09-grid-head.txt`, `live/12-grid-main.txt`). The larger §7.4.4 steps widened it. 13c owns `ProductCard.tsx:17`, and the body names this.

**N4. Three more rules no test pins, for the later PRs that touch them:**

- a food token's value (M33): 13b should pin the food tokens it adds;
- a second top-level rule removing the ring on one element (M36): the ring test reads only the `:focus-visible` rule;
- a `transition-*` class in TSX (M37): the motion test reads only `theme.css`, so 13c and 13d should keep to `motion-press`, `motion-lift` or `motion-safe:`.

**N5.** The header now relies on CSS container queries (`Header.tsx:111`, `:92`). The reference README's browser floor says "No container queries" (Safari 15.4, Firefox 121), and `apps/web/vite.config.ts` sets no build target. Where container queries are unsupported, the cart stays in row 1 at narrow widths, with the overlaps M38 and M39 show. The per-language breakpoints (17.75rem, 22.25rem) are debt the body names: a new locale or a longer "Cart" label needs a new value.

## What is left, and who would hit it

| Left or not verified | Who would hit it | Rank |
|---|---|---|
| Vietnamese signed in: two rows from 1200 px (N1) | users; clean, no overlap | Note: Kane's call on §7.4.6 |
| Menu cards scroll sideways at 175–200 % on narrow phones (N3) | users with large text, until 13c | Note, 13c |
| Sign-in card square on five routes (`AuthForm.tsx:33`) | users, until 13d | Note, 13d |
| Checkout note `textarea` bounded by `line` only (pre-existing) | users, until 13d | Note, 13d |
| `max-w-prose` stays 65ch | 13c and 13d, if they reach for it; the body names `max-w-(--container-prose)` | Note |
| Fixed per-language cart breakpoints (N5) | a PR that adds a locale or renames "Cart" | Note |
| Real devices, other browsers, OS-level text scaling | users on Safari, Firefox or mobile large-text settings; the breakpoints follow the root font size, so a browser that scales text without changing it is untested | not verified, by the author or me |
| Screen reader on the new wrap order | the DOM order is unchanged, so the reading order is too; the focus order follows the rows top to bottom (checked at 320 vi, 390 en, 1440 vi) | low |
| CodeRabbit did not read the last merge commit | the merge is a clean merge of `main` (tree checked) | none |

## Not verified

- Real devices, browsers other than Chromium, and OS text-scaling settings.
- A screen reader.
- `npm audit` and a lockfile-only install: not named in the brief; the package files are unchanged and CI's `audit` passes.

```json
{
  "verdict": "pass with conditions",
  "commit": "349370d98b9b3a783ae3157834c3c3efebe32214",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "e2e/header.spec.ts passes while B1-type overlaps return: it measures only links and buttons, only vi, only 320/360 px at 100 % text (M38, M39, M40 exit 0)",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 9 },
        { "file": "e2e/header.spec.ts", "line": 4 },
        { "command": "M39 (vi cart rule removed), npm run build -w @poke-life/web, npx playwright test e2e/header.spec.ts", "output": "1 passed, exit 0; grid probe: cart over the slot badge at 320, 340, 360 px vi, 100 % text" },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/a73e7c69ec3201e63ea09c90db5722b7ed073618/pr/56/349370d/review-20261211T030157Z/logs/spec-breaks" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "@font-face pinned only for family and weight: unicode-range swapped between the latin and vietnamese faces (M34) and font-display block (M35) pass all 349 tests",
      "evidence": [
        { "file": "apps/web/src/app/theme.test.ts", "line": 202 },
        { "command": "M34: unicode-range of be-vietnam-pro-vietnamese-400 and -latin-400 swapped; npx vitest run (apps/web)", "output": "Tests 349 passed (349), exit 0" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "Vietnamese signed in keeps two header rows from 1200 px (§7.4.6 says one row); clean wrap, declared, needs Kane's decision", "evidence": [{ "file": "apps/web/src/app/Header.tsx", "line": 54 }] },
    { "id": "N2", "severity": "note", "title": "320 px, 200 % text, vi: the cart pill ends 10 px past the viewport (main: 116 px)", "evidence": [{ "file": "apps/web/src/app/Header.tsx", "line": 92 }] },
    { "id": "N3", "severity": "note", "title": "Menu cards scroll sideways at 175-200 % text on 320-375 px (wider than on main); 13c's page", "evidence": [{ "file": "apps/web/src/features/menu/ProductCard.tsx", "line": 17 }] },
    { "id": "N4", "severity": "note", "title": "Unpinned: food token values (M33), a second rule removing the ring (M36), transition classes in TSX (M37)", "evidence": [{ "file": "apps/web/src/app/theme.test.ts", "line": 216 }] },
    { "id": "N5", "severity": "note", "title": "The header relies on container queries, which the reference's browser floor excluded; per-language cart breakpoints are named debt", "evidence": [{ "file": "apps/web/src/app/Header.tsx", "line": 111 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 56: 23 changed, 1 outside, explained in ## Scope (e2e/header.spec.ts, allowed by the coordinator); the merges bring only main's files" },
    "tests_added": { "result": "pass", "reason": "e2e/header.spec.ts, theme.test.ts (colour blocks, every token vs tokens.css, font faces, focus ring, motion guard), a Header.test.tsx case; gaps in S1 and S2" },
    "failing_first": { "result": "pass", "reason": "author: the e2e case red on 7a32646, each earlier survivor red, Field.test.tsx red on main; reproduced here: the e2e case exits 1 on 7a32646's web code, and 14 mutants are killed" },
    "no_comments": { "result": "pass", "reason": "no comment added in CSS, TS, TSX or the e2e spec" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over 15 commits: no leaks; no private path, address or port in the new commits, the body, the answer comment or the author's logs" },
    "live_scenario": { "result": "pass", "reason": "every condition of the plan's Live paragraph holds at 349370d from npm run db:reset, cash order PLACED (live/04-browser.txt)" }
  }
}
```

Verdict: pass with conditions

