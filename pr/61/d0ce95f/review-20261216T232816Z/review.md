# Review 6382257285 on #61

- Reviewed commit: `d0ce95f84c0a20ab644f20afd66dc3b56921d30b`
- Submitted: 2026-12-16T23:28:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d0ce95f84c0a20ab644f20afd66dc3b56921d30b, run in a fresh scratch clone on codebox merged with `main` fcc2d35 (the same tree, `f3222170`).

**Fail.** The three pages match the reference and every check the plan names passes at this head, but signed in, a name wider than its row is neither cut nor wrapped below 1200 px, so every page scrolls sideways: at 320 px with 200 % text for the plan's own long name, and at 100 % text for any name of about 40 characters or more (the contract allows 100). One class fixes it (B1).

Logs: [review logs](https://github.com/KaneNguyen03/poke-life/tree/9b962557db297ac20d26963de9321ca2f623412d/pr/61/d0ce95f/review-20261216T212529Z). `live/` holds every measurement as JSON, `mutants/` each break with its diff and output, `tools/` the scripts, `compare/` the side-by-side sheets; the captures are recorded by name, size and sha256 in `not-kept.txt`.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: 747 (contracts 11, domain 191, api 116, web 429) |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0: 268 passed |
| E2E | `npm run db:reset`, `npm run test:e2e` | exit 0: 13 passed (1.8 min) |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0: 75/75 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 61` | exit 0: plan PR 13c, 16 changed, 0 outside |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0: 8 commits, no leaks |
| QA scripts | `bash scripts/qa/qa.test.sh` | exit 0: 269/269 in 416 s, no stall |
| CI | `gh pr checks 61` | every job green on d0ce95f (CI 48928713353, pr-guards 48928876853, planted-defects 48928713525, qa-scripts 48928713378) |
| Merge | `git merge-tree --write-tree origin/main HEAD` | `f3222170`, the tree I tested |

### Live scenario (plan 13c), from `npm run db:reset`, then `npm run dev`, one browser context

| Plan condition | Expected | Seen | |
| --- | --- | --- | --- |
| Reference bowl | 924 kcal, 186,000 ₫ | `924 kcal`, `186,000 ₫` | pass |
| Cucumber at 3 | + disabled, "Max 3" | disabled, "Max 3" visible | pass |
| Add it, then Classic Salmon | two lines | Custom bowl 186,000 ₫, Classic Salmon 159,000 ₫, subtotal 345,000 ₫, cart count 2 | pass |
| Captures | 3 pages × 2 widths × 2 schemes × 2 languages | 24 full pages and 3 first screens, compared below | pass |
| Tab through `/build` at 390 | nothing hidden under the bar | 41 stops from the header, 0 covered, focus ring on each | pass |
| Targets at 390 | at least 44 × 44 | 0 under on `/`, `/build`, `/cart` | pass |
| One solid brand action per state | §7.4.1 | menu without a session "Try the demo"; with a demo running none; builder empty and with a valid bowl "Add to cart"; cart with lines "Checkout"; empty cart "Build a bowl"; light and dark | pass |
| Reduced motion | `0s` | bowl card, ingredient card, "Try the demo", "Add", stepper +, "Add to cart", "Checkout": `0s` (`0.2s` without it) | pass |
| Signed in, 1200 and 1440 px, en and vi, "Demo guest" and "Nguyễn Thị Minh Khai" | one row, no overlap, long name cut | one row; "Demo guest" 83 px whole; the long name 92 px at 1200 and 132 px at 1240 and 1440, `text-overflow: ellipsis`; no email | pass |

By keyboard alone (Tab and Enter): Classic Salmon added from the menu, the header's "Build a bowl", the reference bowl built (924 kcal, 186,000 ₫), "Add to cart", "One more Custom bowl" (quantity 2), "Remove Classic Salmon" (one line left), then "Checkout" reached `/checkout`.

### Breaks (each applied alone, run, reverted; nothing pushed)

Unit, `npm test -w @poke-life/web`:

| # | Change | Result |
| --- | --- | --- |
| U1 | Stepper − enabled at 1 (`count < 1`) | killed: "disables − at 1 and + at its maximum" |
| U2 | Stepper + enabled at the maximum (`count > max`) | killed (4 tests) |
| U3 | "Max" pill shown one below the maximum | killed: "shows "Max 3" and disables + once Cucumber…" |
| U4 | The cart renders its own stepper (main's markup) instead of `shared/ui/Stepper` | **survived** (429 of 429 pass) |
| U5 | The email put back in the header | killed |
| U6 | "Signed in as" shown on screen | killed |
| U7 | Hero photo given the lazy bowl-card place | killed |
| U8 | Banner "Build a bowl" solid brand: a second solid action on the menu, with or without a demo | **survived** |
| U9 | Bottom bar without `scroll-padding-bottom` | **survived** |
| U10 | `data-action="increment"` renamed | killed (5 tests) |
| U11 | Held "Sign in" pill made visible | killed |
| U12 | Ring on the ingredient disc removed | survived |
| U13 | Summary card's `shadow-(--shadow-lg)` made the bare `shadow-lg` | survived |
| U14 | Header name caps removed | survived |
| U15 | "Open admin view" solid | killed |
| U16 | Cart "Remove" solid brand: a second solid action in the cart | **survived** |
| U17 | Meat dropped from the diet tag order | killed |
| U18 | An unavailable product dims its whole card | survived |
| U19 | The hero's English name changed | killed |
| U20 | Menu loading line without `min-h-svh` | survived |

Header e2e, `npm run build -w @poke-life/web` then `npx playwright test e2e/header.spec.ts`:

| # | Change | Result |
| --- | --- | --- |
| M38 | English cart breakpoint `@max-[17.75rem]` → `@max-[10rem]` | killed: "Poke Life / Cart0", "Customer view / Cart0" at en 390 px 200 % |
| M39 | Vietnamese cart rule removed | killed: "Giao diện khách hàng / Giỏ hàng0" at vi 320 and 360 px |
| M40 | The nav's `flex-wrap` removed | killed: "Cart0 past the edge" at en 390 px 200 % and vi 320 px |
| M41 | Slot badge `-mt-1` → `-mt-8`, over the "Poke Life" text | **survived** (1 passed) |
| M42 | Session row `flex-wrap` → `flex-nowrap` | killed: "Demo guest / Sign out" at 390 px 200 % |

## Blockers

**B1. Signed in, below 1200 px a long name is neither cut nor wrapped, so every page scrolls sideways.** `apps/web/src/app/Header.tsx:61`. The session block is a `basis-full` flex item with no `min-w-0`, and its name is now `truncate` (`white-space: nowrap`, line 63). So the block cannot be narrower than the whole name, and the caps apply only from `xl`. `scrollWidth` on the dev server (`live/17` to `19`, `live/30-longname-*.json`):

| Name | Text | Window | Head | `main` fcc2d35 |
| --- | --- | --- | --- | --- |
| "Nguyễn Thị Minh Khai" (the plan's example) | 200 % | 320 px | 330 on `/`, `/build` and `/cart`, en and vi: 6 of the 120 signed-in cells | 383 with any name (`main` overflows at 200 %) |
| 40 characters | 100 % | 320 px | 323 | 320, none |
| 100 characters (`packages/contracts/src/auth.ts:44` allows 100) | 100 % | 320 to 390 px | 760 (776 at 768 px) | none |

On `main` the name wrapped. Here it stays on one line without letting its block shrink, so it runs past the edge with no ellipsis (capture `head-longname-n100-390-en.png`). §7.4.6 (Session) says "cut with an ellipsis when it does not fit". The brief's large-text bar holds signed out (120 of 120, confirmed) but not signed in, and the body does not name those cells. The header e2e case cannot see this: it signs in as "Demo guest" only. The header is on every page, so 13d inherits it.

Fix: add `min-w-0` to that `div`. I tried it in my clone: 0 sideways cells for the 20-, 40- and 100-character names at 320, 360, 390, 768, 1024, 1199, 1200 and 1440 px, at 100 % and 200 %, in en and vi (`live/30-longname-headfix.json`); then I reverted it. Add a long-name cell to `e2e/header.spec.ts` (rewrite the name in the API's answer, as `tools/longname.mjs` does) so the fix stays.

## Should fix

**S1. Three rules the plan names have no test.** U4, U8, U9 and U16 survive:

- The cart uses the shared stepper ("the cart uses it too"), `apps/web/src/features/cart/CartPage.tsx:139`: the cart can go back to its own markup with every test green.
- One solid brand action per state (§7.4.1), `apps/web/src/features/menu/MenuPage.tsx:121` and `apps/web/src/features/bowl-builder/controls.tsx:17`: `DemoPanel.test.tsx` pins only the demo button, so a solid banner link (two solids without a session, one with a demo running) or a solid cart "Remove" passes.
- The bar's `scroll-padding-bottom` (plan, §7.4.9), `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:177`.

Fix: server-render assertions in the existing style. Count the `bg-brand` buttons and links in `MenuPage` signed out (1) and with a sandbox session (0), and in `CartContents` with lines (1). Check that a cart line's stepper buttons carry the shared `Stepper`'s classes, and that the summary's class holds `[html:has(&)]:scroll-pb-26`.

**S2. The header e2e case's allowance can hide a real overlap.** `e2e/header.spec.ts:33` lets the wordmark link overlap, by any amount, any element whose computed `pointer-events` is `none`. Today's pair is harmless: the link's 44 px box covers the top 4 px of the slot badge (`108x4` in my scan), and the badge is not interactive. But M41 moves the badge 32 px up, over the "Poke Life" text, and the case still passes (`mutants/M41-badge-over-wordmark.log`, exit 0). Fix: allow that pair only up to the 4 px measured today, or measure the link's text (a `Range` over it) rather than its 44 px box.

**S3. Two differences from the reference that the author's list misses.**

- The text measure. `max-w-prose` compiles to Tailwind's own `max-width: 65ch` (the built CSS has `.max-w-prose{max-width:65ch}`), not §7.4.5's `--container-prose` of 34rem (`apps/web/src/app/theme.css:215`), which the mockup's `.lede` uses (`ui.css:646`). On `/build` at 1440 the intro runs to "…update as / you pick.", where the reference wraps after "crunch." (`compare/builder-1440-1.png`). Lines: `BowlBuilderPage.tsx:356`, `CartPage.tsx:221` (empty-cart panel), and `MenuPage.tsx:156` and `:158` (held by the grid at 1440, so not visible there). 13d's pages use the same class. Fix: `max-w-(--container-prose)`.
- The builder's "Add to cart" icon is `bag-plus` (`BowlBuilderPage.tsx:213`). The reference's summary button uses `i-bag` (`builder.html:367`); `bag-plus` is the bowl card's (§7.4.6, icons). Commit a6c66a7 says "a bag icon … as in the reference". Fix: `iconClass('bag')`.

## Notes

N1. At 390 px with 200 % text the bar is 285 px tall and `scroll-padding-bottom` is 208 px (6.5rem), `BowlBuilderPage.tsx:177`. Chromium centres a control it scrolls to, so my Tab walk found 0 of 41 covered. A browser that scrolls to the nearest edge could leave up to about 77 px of a focused control under the bar; WCAG 2.4.11 still holds (not entirely hidden).

N2. The hero constant (`MenuPage.tsx:31`) is true to its reason: the hero renders before the menu loads. When an admin renames Classic Salmon, changes its photo, marks it unavailable or archives it, the hero keeps the seeded photo and the alt "Classic Salmon poke bowl, from above" (vi "Bát Cá hồi truyền thống, nhìn từ trên xuống"), while the menu shows the change. Nothing can be ordered from the hero, so it is safe. But plan PR 15 may touch only `features/admin/catalog/**` and cannot follow it. Either accept it in PR 15's section, or give the hero an alt that describes the photo rather than a product.

N3. The demo panel's `*:last:text-sm` (`MenuPage.tsx:158`) sets the size of `SessionCheck`'s root, which `features/auth` renders. It is safe in every state I checked: while the session is unknown, both children render nothing and the panel is `empty:hidden`. But a change to `SessionCheck`'s markup would restyle the menu silently. Move the size into `SessionCheck` when a PR may touch `features/auth`.

N4. CodeRabbit's image-host note. Today a customer's browser requests only photos from the app's own origin: every seeded `imageUrl` is `/images/products/<slug>-1024.webp`, and the hero loaded `/images/products/classic-salmon-768.webp`. New with this PR: `/build` loads every signature bowl's photo at once (the "Start from" buttons), and `/cart` loads a product's photo when that product is in the cart. With an `https` `imageUrl` (the write contract accepts one; PR 15 gives real admins the form, and sandbox admins are read-only), the browser would contact that host on `/`, on every `/build` visit, and on `/cart` only for that product, which tells the host what is in the visitor's cart. Only a real admin can set it, so it ranks low. It belongs to plan PR 21a, which configures the web Worker: `Content-Security-Policy: img-src 'self'` (plus any image CDN allowed) and a `Referrer-Policy`. No plan section names these headers yet.

N5. Other survivors, not rules the plan names: U12 (the disc ring the brief asked for), U13 (a bare shadow), U14 (the header caps; the e2e case runs only from 320 to 390 px), U18 (§7.4.6: only the photo dims) and U20 (the loading line's height that stops the footer jump). Class assertions in the existing tests would pin U12, U14, U18 and U20.

N6. The menu's bowl and side cards keep their light shadow in dark (`rgba(92, 52, 24, …)`), from 13a's `cardClass` (`apps/web/src/shared/ui/classes.ts:6` and `:7`). The body names it and the brief gives it to the separate shadow PR, so "later" is the right class.

N7. CodeRabbit's open thread on `MenuPage.test.tsx:143`: the banner link is matched anywhere on the page. Today `MenuPage` renders no other `/build` link, so removing the banner does fail the test; matching inside the banner's `<section>` would keep that true.

## Against the reference

My captures of `/`, `/build` (reference bowl in progress) and `/cart` at 390 and 1440, light and dark, en and vi, in one context with one sandbox, set side by side with `menu-*`, `builder-*` and the first-screen references (sheets in `compare/`):

- **content**: the order of products, sides and ingredients (the API's), the cart count.
- **spec**: the sides' own photos with no caption, the Teriyaki photo, light `line-strong`, side cards at radius lg.
- **later**: 13a's card shadow in dark (N6).
- **defect**: the text measure and the builder's bag icon (S3).

The author's list classes every item it names correctly, and misses S3's two.

The 1440 builder row the coordinator saw, an unselected card stretched to its selected neighbour's height and half empty, is the reference's way. The README's ingredient card row says so ("On desktop the grid row gives both cards of a row the same height; the content stays at the top"). So does `ui.css`: `.ing-grid` is a grid with the default stretch, and `.ing-card:not(.is-selected)` has `align-content: start`. `builder-1440.png` shows it too: Sushi rice stretched beside the selected Brown rice. Measured here: Mango 164 px tall beside the selected Edamame, with 91 px of content.

The cart has no reference; against §7.4.6 it holds, light and dark. It has one card of lines with hairlines, a 48 px photo or the bowl's drawings per line, the kcal pill, Fraunces prices, the shared stepper and a text "Remove". The totals card has the subtotal in Fraunces xl and "Checkout" as the one solid action; the empty cart has "Build a bowl" solid.

## Header

- Signed out: one row from 1024 to 1440 px, en and vi. On phones from 320 to 390 px nothing overlaps, apart from the allowed pair, and nothing passes the edge.
- Signed in, with "Demo guest" and with the long name: one row at 1200, 1240 and 1440 px; two rows from 1024 to 1199 px (the session on its own row, §7.4.6), with no overlap. The long name is cut at 92 px, then 132 px, with an ellipsis. Its accessible text is "Signed in as Nguyễn Thị Minh Khai" (aria snapshot), which is not on screen, and the banner's text has no `@`. At 1200 px my overlap scan listed the name's inner span against "Sign out": that span is clipped by its `overflow: hidden` parent, and the capture shows no overlap (`header-long-1200-vi.png`).
- While the session is checked (refresh held): the banner reads "Checking your session…" once. The held pill is an `aria-hidden` span with `visibility: hidden`, outside the Tab order (stops: Poke Life, Build a bowl, Cart, en, vi, then the page). The header is 145 px tall before and after.
- The e2e case measures the slot badge and the name, runs in en and vi, and has the 390 px 200 % cell; M38, M39 and M40 each turn it red. Its allowance is S2. It checks header items past the edge rather than page scroll, which would catch B1 if the case had a long name.

## Large text and layout shift

- Signed out, on `/`, `/build` (reference bowl in progress) and `/cart` (two lines), × 320, 340, 360, 375 and 390 px × 100, 150, 175 and 200 % × en and vi: 120 of 120 cells without sideways scroll. Signed in with "Nguyễn Thị Minh Khai": 114 of 120; the 6 others are B1.
- Layout shift of `/`, the sum of the shifts, 3 loads each with the products answered at once and after 1 s:

| Build | 390 px | 1440 px |
| --- | --- | --- |
| `main`, dev server | 0.186 to 0.197 | 0.057 to 0.100 |
| head, dev server | 0.059 to 0.062 | 0.016 to 0.017 |
| `main`, production build | 0.186 to 0.852 | 0.057 |
| head, production build | 0.059 to 0.062 | 0.016 to 0.017 |

What is left at 390 px is the banner moving when the demo panel appears, and the language switch at the font swap, as the body says.

## Dark mode, shadows and contrast

Computed `box-shadow`, measured under reduced motion so no transition is sampled, light then dark:

- summary card: `rgba(92, 52, 24, 0.07) 0px 2px 6px, rgba(92, 52, 24, 0.28) 0px 26px 50px -16px`, then `rgba(8, 5, 3, 0.45) …, rgba(8, 5, 3, 0.7) …`;
- bottom bar: `--shadow-bar`, light then dark (`rgb(63, 52, 42) 0px -1px 0px`);
- cart lines card (`--shadow-md`) and totals card (`--shadow-lg`): dark values in dark;
- banner discs (`--shadow-sm`): dark values in dark;
- ingredient cards: none, as §7.4.6 gives them none;
- bowl and side cards: N6.

The diff adds no bare `shadow-sm`, `shadow-md`, `shadow-lg` or `transition-*` class. The disc ring is `rgb(234, 220, 203)` in light and `rgb(63, 52, 42)` in dark, the `line` token.

Contrast, WCAG formula, truncated, light then dark:

- selected card: name 13.18 / 11.33, kcal line 5.39 / 6.64, border 4.04 / 4.88;
- "Max 3": 8.93 / 9.96;
- diet tag: 5.96 / 7.59;
- summary: price 16.03 / 14.27, kcal 6.56 / 8.36, flame (`brand`) 4.92 / 6.15.

Each matches its §7.4.3 row. The ring on the rice and tofu discs is 1.34 / 1.33 against the card: a hairline on a decorative disc, and §7.4.3 asks no ratio of `line`. The disabled stepper is exempt (dashed `line-strong`, 45 %).

## Touch and keyboard

No control is under 44 × 44 px at 390 on the three pages. Tab order: `/build` at 390, 41 stops from the header, none under the bar; the focus ring (`solid 3px`, the `focus` colour) on every stop of `/build` (41), `/` (19) and `/cart` (12) in light, and on every stop of a shorter walk of `/build` in dark, which ended in the bar. Reduced motion gives `0s` on cards and buttons. At 200 % text the stepper's buttons stay 44 px with 20 px icons, and the count is 44 px Fraunces in a 56 px box: legible, and the row is usable (`build-390-200pct-salmon-card.png`).

## The author's departures

- **Hero constant:** the reason holds and it is safe; it costs PR 15 an accepted gap (N2).
- **Held "Sign in" pill and screen-reader text:** the reason holds (the header is 145 px before and after the check, and `/` shifts less), and it is safe (not focusable, not announced; a screen reader hears one "Checking your session…"). Nothing for 13d. **Cart label allowed to wrap:** M38 to M40 are still caught; safe.
- **Fixed 44 px stepper buttons:** the reason holds; at 200 % text a rem-sized button would push the row past 320 px. Safe: the targets are 44 px, the icons legible, and the count grows.
- **Demo panel child selector:** N3.
- **Long name by renaming the sandbox guest in the checkout's own database:** a fair way to send a real name through the real path (I rewrote the API's answer in the browser instead and saw the same at 1200 and 1440). But only 1200 and 1440 px were measured, which is how B1 was missed.
- **One allowed pair, items past the edge:** S2.
- **1,021 lines against 600:** matches the diff (733 added, 288 removed, 232 of them in tests); the plan expected about 850 lines of restyle.
- **Image hosts:** N4.
- **Not verified by the author:** I ran the clean clone and the live scenario at d0ce95f itself; the last commit adds only three test files (`git diff --stat 39fdaaa d0ce95f`). I measured layout shift on a production build (table above), large text signed in (B1), and the long name from 1024 to 1199 px (two rows, no overlap).

## Scope and hygiene

- Every changed path is in 13c's "May touch" (plan-scope exit 0). Untouched: `shared/ui/ProductPhoto*`, `shared/ui/IngredientDrawing*`, 13a's other `shared/ui` files, `theme.css` and 13d's pages.
- Existing tests: additions only (`git diff origin/main...HEAD` removes no line from the four existing test files). `e2e/` differs from `main` only in `header.spec.ts`. Each locale file gains 5 keys and changes none. The header diff leaves the banner, the link names, the cart link's `aria-live`, `aria-atomic` and `cart-count`, `current-user`, the language group and "Sign in" and "Sign out" as they were; the existing tests that pin the plan's listed markup pass unchanged.
- No added comment (`git diff origin/main...HEAD | grep -E '^\+.*(//|/\*|#)'`, links and data URIs aside: none).
- Body: 36 lines with `Why`, `What changed`, `Tradeoffs`, `Blast Radius` and `Verification` in order; it names what it leaves, and its figures match the diff and my runs. Its large-text claim covers signed-out pages only (B1).
- No token, password, private address, port or path of this machine in any of the 8 commits (each one's `git show`), the body, the comments or the author's saved logs on `qa-logs` (ports appear as `<port>`).

## Not verified

- Other browsers: everything ran in Playwright's Chromium 1255; N1 concerns browsers that scroll differently.
- Real text-size settings: "% text" is the root font size, as the author measured it.
- A registered, non-sandbox customer: the long names came from rewriting the sandbox guest's name in the API's answers, in the browser.

## Verdict record

```json
{
  "verdict": "fail",
  "commit": "d0ce95f84c0a20ab644f20afd66dc3b56921d30b",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Signed in, below 1200 px a long name is neither cut nor wrapped: the session block has no min-w-0, so every page scrolls sideways",
      "evidence": [
        { "file": "apps/web/src/app/Header.tsx", "line": 61 },
        { "command": "tools/longname.mjs and tools/live.mjs against the dev server: document.documentElement.scrollWidth signed in", "output": "plan's 20-character name, 320 px, 200 % text: 330 on /, /build, /cart, en and vi; 40 characters at 320 px, 100 %: 323; 100 characters (contract maximum) at 320-390 px, 100 %: 760; main fcc2d35 at 100 %: none; with min-w-0 on the div: 0 cells" },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/9b962557db297ac20d26963de9321ca2f623412d/pr/61/d0ce95f/review-20261216T212529Z" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test pins the cart's use of the shared Stepper, one solid brand action per state on the menu and the cart, or the bar's scroll-padding-bottom",
      "evidence": [
        { "file": "apps/web/src/features/cart/CartPage.tsx", "line": 139 },
        { "file": "apps/web/src/features/menu/MenuPage.tsx", "line": 121 },
        { "file": "apps/web/src/features/bowl-builder/controls.tsx", "line": 17 },
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 177 },
        { "command": "npm test -w @poke-life/web with mutants U4, U8, U9, U16 applied one at a time", "output": "each: Tests 429 passed (429), exit 0" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The header e2e case allows any overlap between the wordmark link and a pointer-events: none element, so a badge over the wordmark text passes",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 33 },
        { "command": "badge -mt-1 changed to -mt-8 in Header.tsx, npm run build -w @poke-life/web, npx playwright test e2e/header.spec.ts", "output": "1 passed, exit 0" }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Two reference differences missing from the author's list: max-w-prose is 65ch, not --container-prose (34rem), and the builder's Add to cart uses bag-plus where the reference uses bag",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 356 },
        { "file": "apps/web/src/features/cart/CartPage.tsx", "line": 221 },
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 213 },
        { "command": "grep -o '.max-w-prose{[^}]*}' apps/web/dist/assets/*.css; grep -n container-prose apps/web/src/app/theme.css", "output": ".max-w-prose{max-width:65ch}; 215:  --container-prose: 34rem;" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "At 390 px and 200 % text the bar (285 px) is taller than scroll-padding-bottom (208 px); Chromium centres focus, so nothing was covered",
      "evidence": [{ "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 177 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The hero constant keeps Classic Salmon's seeded photo and name when an admin changes or removes that product; plan PR 15 cannot touch features/menu",
      "evidence": [{ "file": "apps/web/src/features/menu/MenuPage.tsx", "line": 31 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The demo panel's *:last:text-sm styles SessionCheck's root from features/auth: safe today, silent coupling",
      "evidence": [{ "file": "apps/web/src/features/menu/MenuPage.tsx", "line": 158 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Same-origin photos only today; an admin-set https imageUrl would be fetched on /build at once and on /cart per product; set img-src and Referrer-Policy in plan PR 21a",
      "evidence": [{ "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 335 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Survivors U12, U13, U14, U18 and U20: disc ring, bare shadow, header caps, unavailable dimming, loading height",
      "evidence": []
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "13a's cardClass keeps the light shadow on the menu's cards in dark; the body names it for the shadow PR",
      "evidence": [{ "file": "apps/web/src/shared/ui/classes.ts", "line": 6 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "CodeRabbit's open thread: the banner test matches /build anywhere on the page; scope it to the banner",
      "evidence": [{ "file": "apps/web/src/features/menu/MenuPage.test.tsx", "line": 143 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 61: plan PR 13c, 16 changed, 0 outside the section" },
    "tests_added": { "result": "pass", "reason": "the stepper, the header's session block and held Sign in, the menu's banner and hero, the demo panel's quiet Open admin view and the header e2e case each have a test; S1 lists the rules still unpinned" },
    "failing_first": { "result": "pass", "reason": "the author's log shows M38, M39, M40 and the unit mutants red; I turned U1, U2, U3, U5, U6, U7, U10, U11, U15, U17, U19 and M38, M39, M40, M42 red myself" },
    "no_comments": { "result": "pass", "reason": "no added comment in git diff origin/main...HEAD" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over 8 commits: no leaks; no private address, port or machine path in any commit, the body, the comments or the saved logs" },
    "live_scenario": { "result": "pass", "reason": "from npm run db:reset at d0ce95f: 924 kcal, 186,000 ₫, Cucumber + disabled with Max 3, two cart lines, and every other plan condition held" }
  }
}
```

Verdict: fail
