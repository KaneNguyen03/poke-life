# Review 6287707772 on #56

- Reviewed commit: `7a32646907bb86c478812f76cfde3883a30c7913`
- Submitted: 2026-12-10T20:28:21Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/56#pullrequestreview-6287707772

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 7a32646907bb86c478812f76cfde3883a30c7913, run in a fresh scratch clone on the shared build host (the head merged with `main` `ad4f252`: a fast-forward, the same tree `ed60a51`).

**Fail.** Every check the plan names passes at this head, and the tokens, fonts, icons and components match §7.4 exactly. But the new header's controls overlap one another instead of wrapping when a row runs out of room. That happens in Vietnamese at 360 px with default text, and in both languages once text is enlarged. Only this PR may change `Header.tsx`, so it has to be fixed here (B1).

Logs: [review logs on `qa-logs`](https://github.com/KaneNguyen03/poke-life/tree/0fc7fffe5b335d1e872f28ed1e23f65e3edd5bc2/pr/56/7a32646/review-20261210T192509Z) (`logs/` for the checks and mutations, `live/` for the browser runs, `scripts/` to replay them; images are recorded by name, size and sha256 in `not-kept.txt`).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0, nothing new or upgraded |
| Lint, typecheck, unit, build, lint again | `npm run lint`, `typecheck`, `test`, `build`, `lint` | exit 0 each; contracts 11, domain 191, api 116, web 343 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 27 files, 267 tests, exit 0 |
| E2E, unchanged | `npm run test:e2e` (1-minute load 5.26 at start) | 12 passed, exit 0; CI's `e2e` job also green on `pull/56/merge` |
| Guards | `node scripts/guards/guards.test.mjs` | 75/75 |
| Scope and title | `node scripts/guards/plan-scope.mjs --pr 56`; `pr-title.mjs` | route 13a, 22 changed, 0 outside; title ok |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 6 commits, no leaks; no `.env` tracked |
| Merge result | `git merge-tree --write-tree origin/main 7a32646` | `ed60a51`, equal to the tested tree |
| Packages | `git diff origin/main...HEAD -- '**/package.json' package-lock.json` | empty: no package, no lockfile change |
| CI at the head | `gh pr checks 56` | every job pass |
| Fonts | `sha256sum apps/web/public/fonts/*` | all 12 equal the coordinator's prefixes; the 10 WOFF2 are byte-identical to the mockup's |
| Contrast, derived before reading `theme.test.ts` | own script over `theme.css` (`scripts/contrast.mjs`) | 40 pairs × light and dark equal every §7.4.3 value (truncated) and none is below its minimum; all 19 tokens equal `tokens.css` in both schemes |
| Other tokens | read against `tokens.css` and §7.4.4, §7.4.5 | type, line height, tracking, leading, spacing, containers, radius, light and dark shadows, ease and duration all equal |
| Icons and mark | own script against `drawings.svg` | 17 icon bodies identical; bowl mark identical; `bike`, `card` the author's; stroke 2.4 at 20 px = 2 px, as the mockup's `.i` |
| `@font-face` | own script against `tokens.css` | 10 rules equal in family, weight, style, `swap` and `unicode-range`; `src` under `/fonts/` |
| Test files | `git diff --numstat origin/main...HEAD -- '*.test.*' e2e` | 10, 170 and 25 lines added, 0 removed; `e2e/` unchanged |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|<!--)'` | none added (CSS included) |
| Feature classes vs `main` | Tailwind 4.3.5's compiler on every class in `apps/web/src` (`scripts/tw-diff.mjs`) | one class used by a feature file no longer exists (`rounded-2xl`); the rest resolve, some to new values (N3) |
| Not run | `npm install --package-lock-only`, `npm audit` | the brief allows only `npm ci`; the package files are unchanged and CI's `audit` job is green |

**One break per CI job the PR touches** (each reverted; the clone is clean after each):

| Job | Break | Command | Exit | Catch |
|---|---|---|---|---|
| lint | an unused `const` in `Header.tsx` | `npx eslint --max-warnings 0 src/app/Header.tsx` | 1 | `'unusedProbe' is assigned a value but never used` |
| typecheck | `primary` renamed in the variant map only (M22) | `npx tsc --noEmit -p tsconfig.json` | 2 | `'main' does not exist in type 'Record<ButtonVariant, string>'` |
| unit | the plan's case, light `--color-muted` `#8c7b6f` (M01) | `npx vitest run` (apps/web) | 1 | 5 failed, among them `muted on canvas in light meets 4.5:1` |
| build | `Header.tsx` imports `../shared/ui/Icons.js` | `npx vite build` | 1 | `Build failed with 1 error` |

**Mutations** (27, one at a time, each against the whole web unit suite with `npx vitest run` in `apps/web`, then reverted; `logs/mutations/`):

| # | Change | Result |
|---|---|---|
| M01 | light `--color-muted` → `#8c7b6f` (the plan's case) | killed, 5 tests |
| M02 | light `--color-line-strong` → `#988370`, the first value below 3:1 on `brand-soft` (2.96) | killed, `line-strong on brand-soft in light meets 3:1` |
| M03 | dark `--color-danger-soft` deleted | killed, 3 tests |
| M04 | `--color-surface-muted` renamed in light and dark | killed, 13 tests |
| M05 | `--radius-xl` renamed `--radius-xxl` | **survived** (S2) |
| M06 | `--text-sm` 0.875rem → 0.75rem | **survived** (S2) |
| M07 | `url(https://…)` lower case | killed |
| M08 | `URL( "HTTPS://…" )` upper case | killed |
| M09 | `url('//example.com/…')` protocol-relative | killed |
| M10 | `url('data:image/png;base64,…')` | killed |
| M11 | `url('/fonts/../x.png')` added | killed (the exact list of font files) |
| M12 | a real font `src` rewritten as `/fonts/../fonts/…` | killed |
| M13 | `@import 'https://fonts.googleapis.com/…'` by string | survived, but harmless: `vite build` drops it and the built CSS requests nothing remote |
| M14 | Be Vietnam Pro latin 500 and 600 files swapped | **survived** (S2) |
| M15 | `:focus-visible` ring removed | **survived** (S2) |
| M16 | `--color-muted: #8c7b6f` set in `@layer base :root` instead of `@theme` | **survived** (S1) |
| M17 | the 0.98 press moved outside the reduced-motion guard | **survived** (S2) |
| M18 | cart link's `aria-live`/`aria-atomic` moved to the count, before its `data-testid` | **survived** (S3) |
| M19 | the same, after its `data-testid` | killed, 2 tests |
| M20 | language buttons `min-h-10 min-w-10` (40 px) | survived; the plan checks 44 px live (N6) |
| M21 | nav links `min-h-9` (36 px) | survived; live check (N6) |
| M22 | `primary` renamed in the variant map only | unit survived; typecheck exit 2 |
| M23 | header "Sign in" back to `buttonClass()` (solid) | survived; live check (N6) |
| M24 | `lang` removed from the language buttons | **survived** (S3) |
| M25 | `Field` without `aria-invalid` | killed |
| M26 | bowl mark back inside the wordmark link | killed |
| M27 | `primary` renamed everywhere in `Field.tsx` | survived; harmless, no caller passes `primary` and `tsc` exits 0 |

**Circular tests:** none. `theme.test.ts` reads the real file (`new URL('./theme.css', import.meta.url)`) and holds the pairs and minimums as literals, not values taken from the code under test.

## Live scenario (plan PR 13a, Verification, Live)

From `npm run db:reset` (seed: 20 ingredients, 10 products), then `npm run dev`. One browser context and one demo session for the plan's captures, Playwright 1.65.1 with the cached Chromium build 1255, node 26.13.1, npm 11.20.0.

| Condition | Expected | Seen | |
|---|---|---|---|
| `/`, `/build` signed out, `/orders` after "Try the demo", 2 widths × 2 schemes × 2 languages | one context, one demo | 24 captures; demo `POST` 201 | pass |
| Font requests | app origin, under `/fonts/` | 9 files, all `/fonts/`; 4,639 requests, none to another origin | pass |
| Families (`CSS.getPlatformFontsForNode`) | Fraunces for `h1`, Be Vietnam Pro for text, en and vi, no other | h1 Fraunces; text Be Vietnam Pro, Be Vietnam Pro Medium, Be Vietnam Pro SemiBold; every node a custom font; en and vi | pass |
| Header vs `menu-390`, `menu-1440`, `menu-390-dark-first-screen` | no defect | content: count 0 (reference 2), longer sandbox email; spec: light `line-strong`, `--text-sm` line height on nav, cart and EN/VI, 2 px current bar; no defect at these sizes | pass |
| Tab from the top of `/` through the header | focus ring on each control | skip link, Poke Life, Build a bowl, (Orders), Cart, en, vi, Sign in / Sign out: `solid 3px` `#1f5aa6` (light) or `#8cb8ff` (dark), offset 3px, at 390 and 1440, signed out and in | pass |
| Header controls at 390 | ≥ 44 × 44 | smallest 44 × 44 (en, vi) | pass |
| Cash order | 525 kcal, Placed | summary `525 kcal`; `order-placed` `data-status="PLACED"`; the order page shows Placed | pass |

The plan's scenario passes. B1 comes from the brief's 200 % check and from §7.4.6's 44 px rule at phone widths other than 390.

## Blockers

**B1. Header controls overlap instead of wrapping.** In the header, `apps/web/src/app/Header.tsx:79` gives the nav `min-w-0 flex-1`, and its links are `whitespace-nowrap` (`:11`). When row 2 lacks room, the nav shrinks below its links, and they run under the `ml-auto` language switch (`:20`) instead of the row wrapping. The cart pill is `absolute top-5.75 right-gutter` below 1024 px (`:92`), and row 1 (`:112`) keeps no width free for it, so larger text slides the wordmark under it. Measured at the head (`live/11-text-scale-threshold.txt`, `live/12-width-threshold.txt`, `live/13-header-360-vi.txt`):

- **Vietnamese at 100 % text, signed out:** "Tự làm bát poke" overlaps EN at 360, 340 and 320 px; signed in, "Đơn hàng" overlaps EN at 320 px. At 360 px the link's box spans x 16–142 and EN spans 130–174. The link paints over EN, so EN's usable width is 32 px, under §7.4.6's "at least 44 × 44 px below 640 px".
- **Text enlarged at 390 (root font size):** English from 125 % (Build a bowl over EN); Vietnamese from 110 %. "Poke Life" under the cart from 140 % (en) and 125 % (vi). At 200 % the wordmark, the slot badge, "Build a bowl" and "Orders" are covered (`live/shots/signed-out-text-only-200-at-390.png`, `signed-in-text-only-200-at-390.png`). A 200 % zoom (a 195 px viewport) gives the same overlaps.
- **Not so on `main`:** the same probe on `ad4f252` (`live/09-main-compare.txt`) finds no overlap at 200 % signed out. Signed in, `main` scrolls 48 px sideways but covers nothing.
- **Not in the reference:** the mockup Kane chose (`menu.html`, `menu.vi.html`, opened read-only, `live/14-mockup-scale.txt`) has no overlap at 320 or 360 px or at 125 %, in either language. At 360 px it moves "Đăng nhập" to a row of its own; only at 200 % does its cart cover the wordmark.

Fix: let row 2 wrap as the reference does. Give the nav its content width (drop `min-w-0 flex-1`, or let its links wrap) so the language switch and the session move down when they do not fit. Keep row 1 clear of the cart below 1024 px, for example by reserving the cart's width beside the wordmark block, or by letting the cart take part in row 1's flow; the DOM order stays. Then rerun `scripts/widths.mjs` and `scripts/threshold.mjs` from the logs: 320 to 412 px and 100 to 200 % text, en and vi, signed out and in. Check that no two header controls overlap at 100 % and that each keeps 44 × 44 below 640 px.

## Should fix

**S1. The contrast gate can be bypassed by a colour set outside `@theme`.** `apps/web/src/app/theme.test.ts:108` reads the light palette from the `@theme` block only, and `:109` reads the dark palette from the dark `:root` block only. M16 puts `--color-muted: #8c7b6f` in `@layer base :root` (`theme.css:228`): all 343 web tests pass. In the built CSS `@layer base` comes after `@layer theme`, so light secondary text would render at 3.74:1. The same value inside `@theme` fails 5 tests (M01). Fix: fail on any `--color-*` declaration in `theme.css` outside those two blocks.

**S2. Other §7.4 rules in `theme.css` have no test,** so 13b to 13d can drop them with every check green:

- a renamed radius token (M05, `theme.css:176`), or a changed type step (M06, `:136`);
- the 500 and 600 files swapped between weights (M14, `:43`–`:82`);
- the focus ring removed (M15, `:263`; §7.4.6 "Never removed");
- the press scale moved out of the reduced-motion guard (M17, `:268`; §7.4.9).

Fix, in `theme.test.ts`:

- compare every non-food token of `@theme` and of the dark block with `docs/design/market-table/tokens.css`;
- check each `@font-face` weight against the weight in its file name;
- assert the unlayered `:focus-visible` rule (3 px solid `var(--color-focus)`, offset 3 px);
- assert that `transition` and `transform` appear only inside `@media (prefers-reduced-motion: no-preference)` (13b's static photo scale will need its own exception).

**S3. Two "Must not change" header attributes are pinned by no test.** Moving the cart link's `aria-live="polite" aria-atomic="true"` (`Header.tsx:90`) to the count span, before its `data-testid` (M18), passes all 343 tests. So does removing `lang` from the language buttons (`Header.tsx:26`, M24). The gap predates this PR, but this PR rewrote both elements and added a header case beside them (`Header.test.tsx:83`), which reads the cart link's content and not its attributes. Both hold at this head: checked in the rendered DOM (`live/04-browser.txt`: `lang="en"`/`"vi"`, `aria-pressed`, link "Cart (0)"). Fix: in that case, assert that the cart link's own tag carries `aria-live="polite"` and `aria-atomic="true"`, and that each language button carries `lang` and `aria-pressed`.

**S4. `Field.test.tsx` is not shown failing first.** The author's logs show the theme gate failing on purpose (`build-…/10-gate-mutations.txt`) and the new header case red at `b28c83e` (`fix-…/01-red-b28c83e.txt`). `Field.test.tsx` has no red run. I ran it against `main`'s `Field.tsx`: `× marks an error with aria-invalid and links the hint and the message`, `Tests 1 failed | 1 passed (2)` (`logs/24-field-test-red-on-main.txt`). Fix: add that red run to the PR's evidence.

## Notes

**N1.** `buttonClass` sets `leading-[1.2]` (`apps/web/src/shared/ui/Field.tsx:58`), taken from the mockup in `b28c83e`. §7.4.4 gives quiet buttons `--text-sm` at 1.35 and the main action `--text-base` at 1.55. That is the rule the PR followed, and classed as *spec*, for the nav and the cart pill. Measured: Sign in and Sign out are 14 px/16.8 px. There is no visible difference on one-line 44 px pills at 100 %; at 200 % text a primary button is 44 px tall instead of 49.6. One rule for both would be clearer, and §7.4 wins.

**N2.** `max-w-prose` still gives Tailwind's 65ch, not the new `--container-prose` (34rem, `theme.css:169`). Tailwind 4.3.5 keeps its built-in utility, so the token is reachable only as `w-prose` or `max-w-(--container-prose)` (`logs/08-token-utilities.txt`). Three feature files use `max-w-prose`, unchanged in behaviour. This is a heads-up for 13c's lede.

**N3. What the new scales did to pages this PR does not own.** The only class a feature file uses that no longer exists is `rounded-2xl`, on `AuthForm`'s card (`apps/web/src/features/auth/AuthForm.tsx:33`). That card shows on more than sign-in: `/login`, `/register`, `/admin/login`, the signed-out `/orders` and order page (`SignInFirst`), and the signed-out checkout with a cart. Each is square until 13d.

Other classes keep working with new values (`logs/07-feature-classes-vs-main.txt`): `rounded-lg` and `rounded-xl` are now 24 and 32 px; `text-xs` to `text-4xl` are one step larger; `tracking-tight` is −0.02em. Feature `h1`s keep `text-4xl font-semibold`, so they render 48 px/600 at 390 where §7.4.4 wants 40 px/650. That is half-way, as the plan allows; the base rule itself is right (a bare `h1` is 40 px/1.08 weight 650 at 390, 48 px/1.05 at 1440, `live/07-components.txt`).

Nothing renders broken there. I audited every text node on `/`, `/build`, `/cart`, `/checkout`, `/pay/:id`, `/order-placed/:id`, `/orders`, `/orders/:id`, `/login`, `/register`, `/admin/login` and the not-found page, at 390 and 1440, light and dark (`live/04`, `05`, `06`). None is below its minimum, no control is hidden, and nothing overflows at 390. The author's "sign-in card" is the only broken-looking item, on the routes above.

**N4.** The checkout note `textarea`'s only boundary is `line`: 1.24:1 light, 1.47:1 dark (`apps/web/src/features/checkout/fields.tsx:4`). §7.4.2 says `line` is never a control's only boundary. This is unchanged from `main` and belongs to 13d.

**N5.** §7.4.6 puts the session in row 2 on phones. Signed in at 390, the build gives it a row of its own (`Header.tsx:54`), as the reference `order-390.png` does. The departure follows the reference and costs no later PR anything; the §7.4.6 sentence could say the same in a docs PR.

**N6.** The 44 px targets and the quiet header "Sign in" are checked live, not by unit tests (M20, M21 and M23 survive), as the plan designs it. The live run measured both.

## The author's departures

| Departure | True? | Safe? | Cost to a later PR |
|---|---|---|---|
| `--color-food-salmon`, `--color-food-greens-light` added now | yes, `BowlMark` fills with them (`Icon.tsx:35`–`36`); values equal `tokens.css` | yes: drawing only, as §7.4.2 allows; the test exempts `food-` from the dark rule, matching §7.4.2 | none; 13b adds the others and must not redefine these two |
| EN before VI by sorting | yes: `LOCALES` is `['vi', 'en']` (`packages/contracts/src/auth.ts:31`); `[...LOCALES].sort()` copies it | yes | none; a third locale would sort alphabetically |
| Icons at 20 px, the reference's pills at 16 | yes: §7.4.6 allows 20 or 24 only | yes | pills are a little taller than the mockup (kcal pill 28 px); *spec* |
| Signed in at 390, the session takes its own row | yes; it matches `order-390.png` (N5) | yes | none |
| `Field.test.tsx` and one new `Header.test.tsx` case | yes: beside listed files; plan-scope 0 outside; additions only | yes | none (S3, S4) |
| Wordmark link text only, mark beside it | one tab stop and one link, named exactly "Poke Life" (accessibility snapshot); the mark is `aria-hidden` and `focusable="false"`; a click on the mark from `/build` lands on `/` (the link's `::after` covers the wrapper); the focus ring outlines the text only | yes | none |
| `bike` and `card` drawn by the author | the same root attributes as the 17 (24 grid, stroke 2.4, round caps and joins, no fill); seen at 20 and 48 px in both schemes | yes | none |
| Nav and pill line height 1.35, current bar 2 px, classed *spec* | yes: §7.4.4 `--text-sm` 1.35 below 1024 (1.55 from 1024, measured), §7.4.6 2 px bar | yes | none; but buttons went the other way (N1) |
| Three `401`s on the signed-out refresh probe | the same on `main`: one `POST /api/v1/auth/refresh 401` per load of `/`, three loads, three 401s at both commits (`live/05`, `live/09`) | not from this PR | none |
| 817 changed lines without the fonts, 217 over | yes: 754 + 63 outside `public/fonts/`; `theme.css` 376, its test 170 | the plan allows it with the reason given | none |
| E2E not run locally | I ran it: 12 passed; CI green | — | none |

Also checked:

- **Must not change**, in the rendered DOM and the tests: `banner`; one `<main id="main">` (`Shell.tsx`; the e2e that reads it passes); links "Poke Life", "Build a bowl", "Orders", "Cart (0)"; `aria-live` and `aria-atomic` on the cart link; `cart-count`, last on its element; `current-user`; the "Language" group, with `aria-pressed` and `lang` on each button; "Sign in", "Sign out"; no route changed; the `Field` and `buttonClass` exports kept.
- **Licences and preloads:** both licence texts are served (200, `text/plain`); `index.html` preloads the Latin files of Fraunces and of Be Vietnam Pro 400.
- **Motion:** every transition sits under `no-preference`; under `reduce` the computed `transition` is `all 0s`.
- **Hygiene:** no private detail in the 6 commits, the body, the evidence comment, the thread replies or the author's saved logs (ports and paths appear as variables). The body is 39 lines with the six headings in order, and its figures match the diff and the logs.

## Not verified

- **Real devices:** "text scaled" here means a larger root font size, plus a 200 % zoom emulated as a 195 px viewport, in headless Chromium. Android's and iOS's own large-text settings were not run on real devices.
- **`npm install --package-lock-only` and `npm audit`:** not run, because the brief allows only `npm ci`. The package files are unchanged and CI's `audit` job is green.
- **13d's dialogs and live-update states:** the cancel confirmation, the `CART_STALE` panel and the timeline highlight were not opened, because they need races or admin actions. Their classes are covered by the class diff (N3).

```json
{
  "verdict": "fail",
  "commit": "7a32646907bb86c478812f76cfde3883a30c7913",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Header controls overlap instead of wrapping: nav links under the language switch (vi at 320-360 px, text from 110-125 %), wordmark under the cart from 125-140 %; regression from main, absent from the reference",
      "evidence": [
        { "file": "apps/web/src/app/Header.tsx", "line": 79 },
        { "file": "apps/web/src/app/Header.tsx", "line": 92 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/0fc7fffe5b335d1e872f28ed1e23f65e3edd5bc2/pr/56/7a32646/review-20261210T192509Z/live/12-width-threshold.txt" },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/0fc7fffe5b335d1e872f28ed1e23f65e3edd5bc2/pr/56/7a32646/review-20261210T192509Z/live/11-text-scale-threshold.txt" },
        { "command": "node scripts/shot360.mjs (360 x 800, vi, signed out)", "output": "Tự làm: 16..142 | en: 130..174 | vi: 174..218 (EN usable 32 px)" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The contrast gate reads only @theme and the dark :root block; a --color-* set elsewhere in theme.css (M16) passes every test",
      "evidence": [
        { "file": "apps/web/src/app/theme.test.ts", "line": 108 },
        { "command": "M16: --color-muted: #8c7b6f in @layer base :root; npx vitest run (apps/web)", "output": "Tests 343 passed (343), exit 0" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Non-colour tokens, @font-face weights, the focus ring and the reduced-motion guard are pinned by no test (M05, M06, M14, M15, M17 survive)",
      "evidence": [
        { "file": "apps/web/src/app/theme.css", "line": 263 },
        { "file": "apps/web/src/app/theme.css", "line": 268 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/0fc7fffe5b335d1e872f28ed1e23f65e3edd5bc2/pr/56/7a32646/review-20261210T192509Z/logs/mutations/00-run.txt" }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The cart link's aria-live/aria-atomic and the language buttons' lang (Must not change) are pinned by no test (M18, M24 survive)",
      "evidence": [
        { "file": "apps/web/src/app/Header.test.tsx", "line": 83 },
        { "file": "apps/web/src/app/Header.tsx", "line": 90 },
        { "file": "apps/web/src/app/Header.tsx", "line": 26 }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "Field.test.tsx has no red run in the author's evidence",
      "evidence": [
        { "command": "Field.tsx from origin/main, Field.test.tsx from the head: npx vitest run src/shared/ui/Field.test.tsx", "output": "× marks an error with aria-invalid and links the hint and the message; Tests 1 failed | 1 passed (2)" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "Buttons use the mockup's line height 1.2, not §7.4.4's 1.35 and 1.55", "evidence": [{ "file": "apps/web/src/shared/ui/Field.tsx", "line": 58 }] },
    { "id": "N2", "severity": "note", "title": "max-w-prose stays 65ch; --container-prose is reachable only as w-prose or max-w-(--container-prose)", "evidence": [{ "file": "apps/web/src/app/theme.css", "line": 169 }] },
    { "id": "N3", "severity": "note", "title": "Only rounded-2xl was lost from feature files: AuthForm's card on five routes, square until 13d; nothing else renders broken", "evidence": [{ "file": "apps/web/src/features/auth/AuthForm.tsx", "line": 33 }] },
    { "id": "N4", "severity": "note", "title": "Checkout note textarea bounded by line only (pre-existing, 13d's)", "evidence": [{ "file": "apps/web/src/features/checkout/fields.tsx", "line": 4 }] },
    { "id": "N5", "severity": "note", "title": "Signed-in session on its own row at 390 follows the reference, not §7.4.6's wording", "evidence": [{ "file": "apps/web/src/app/Header.tsx", "line": 54 }] },
    { "id": "N6", "severity": "note", "title": "44 px targets and the quiet header Sign in are checked live only (M20, M21, M23 survive)", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 56: route 13a, 22 changed, 0 outside the section" },
    "tests_added": { "result": "pass", "reason": "theme.test.ts (40 pairs x 2, 19 tokens, url rule), Field.test.tsx, one Header.test.tsx case; gaps in S1-S3" },
    "failing_first": { "result": "fail", "reason": "gate mutations and the header case are shown red; Field.test.tsx is not (S4); I made it fail on main's Field.tsx and killed 13 mutations" },
    "no_comments": { "result": "pass", "reason": "no comment added in CSS, TS, TSX or HTML in the diff" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over the 6 commits: no leaks; no private path, address or port in the commits, the body, the comments or the saved logs" },
    "live_scenario": { "result": "pass", "reason": "every condition of the plan's Live paragraph holds at the head from npm run db:reset (live/04-browser.txt); B1 lies outside the plan's sizes" }
  }
}
```

Verdict: fail

