## Comment 7794219230 at 2026-12-17T03:40:36Z

https://github.com/KaneNguyen03/poke-life/pull/61#issuecomment-7794219230

### QA fixes for review 6382257285

New head `dda7843`, `main` (`6b7598c`, #60) merged in as `d061a3f`.

| Finding | Status | Commit |
| --- | --- | --- |
| B1 a long signed-in name scrolls the page sideways below 1200 px | fixed | `216b259` |
| S1 the cart's shared stepper, one solid action per state, the bar's `scroll-padding-bottom`: no test | fixed | `01d8202`, `dda7843` |
| S2 the header case's wordmark allowance hides a real overlap | fixed | `216b259` |
| S3 `max-w-prose` is 65ch, not `--container-prose`; `bag-plus` on the summary button | fixed | `137e5fd` |
| N1 the bar's height at 200 % text | left (Note), as the coordinator recorded | n/a |
| N2 the hero's constant | left (Note): plan PR 15 | n/a |
| N3 the size set on `SessionCheck`'s line | left (Note): 13d | n/a |
| N4 image hosts | left (Note): plan PR 21a | n/a |
| N5 class assertions for the ring, the caps, the photo's dimming, the loading height | fixed | `01d8202` |
| N6 13a's card shadow in dark | left (Note): its own PR | n/a |
| N7 the banner link matched anywhere | fixed | `01d8202` |

**B1.** `min-w-0` on the session block (`Header.tsx:61`), so the block can be narrower than the name and `truncate` cuts it. Signed in with names of 20 ("Nguyễn Thị Minh Khai"), 40 and 100 characters (the contract's maximum) written into the API's answer in the browser; `document.documentElement.scrollWidth` on `/`, dev server, 320, 360, 390, 768, 1024, 1199, 1200 and 1440 px × 100 and 200 % × en and vi (96 cells):

| Name | Text | `d0ce95f`: cells sideways (widest page) | `dda7843`: cells sideways |
| --- | --- | --- | --- |
| 20 characters, "Nguyễn Thị Minh Khai" | 100% | 0 of 16 | 0 of 16 |
| 20 characters, "Nguyễn Thị Minh Khai" | 200% | 2 of 16 (330 px at 320–320 px) | 0 of 16 |
| 40 characters | 100% | 0 of 16 | 0 of 16 |
| 40 characters | 200% | 6 of 16 (626 px at 320–390 px) | 0 of 16 |
| 100 characters | 100% | 6 of 16 (730 px at 320–390 px) | 0 of 16 |
| 100 characters | 200% | 12 of 16 (1530 px at 320–1199 px) | 0 of 16 |
| all | | 26 of 96 | 0 of 96 |

New e2e test, "the longest name the contract allows, 100 characters, is cut and pushes no header item past the edge…" (`e2e/header.spec.ts`), rewrites the name in the `/demo/sandboxes` and `/auth/refresh` answers. With `d0ce95f`'s header (`min-w-0` removed): `npx playwright test e2e/header.spec.ts` exit 1, "1 failed, 1 passed", the name past the edge in all six cells. On the head: exit 0, 2 passed. The probe now measures what is drawn: a box is clipped by any overflow-clipping parent inside the header, so a truncated name's inner span is measured at its visible width.

**S1.** New tests in the existing style. `MenuPage.test.tsx` "keeps one solid brand action: "Try the demo" when signed out, none once a demo runs" counts the `bg-brand` links and buttons of a loaded menu (1 signed out, 0 with a sandbox session). `CartPage.test.tsx` "makes "Checkout" the one solid brand action and draws each line's stepper with the shared Stepper" (solid: `["Checkout"]`; the line's − and + classes equal `Stepper`'s). `BowlBuilderPage.test.tsx` "sets scroll-padding-bottom from the phone bar…" (`max-lg:[html:has(&)]:scroll-pb-26` on the summary). `npx vitest run --root apps/web <folder>`, each mutant applied alone, then reverted:

| Mutant | Exit | Failing test |
| --- | --- | --- |
| U4 the cart renders its own stepper (`main`'s markup) | 1 | "makes "Checkout" the one solid brand action and draws each line's stepper…" |
| U8 the banner's "Build a bowl" solid | 1 | "keeps one solid brand action…" |
| U9 the bar without `scroll-padding-bottom` | 1 | "sets scroll-padding-bottom from the phone bar…" |
| U16 the cart's "Remove" solid | 1 | "makes "Checkout" the one solid brand action…" |

**S2.** The wordmark link is measured by its text (a `Range` over it) when it meets an element that takes no pointer events; every other pair keeps its box, so the 44 px target still counts against controls. `npm run build -w @poke-life/web && npx playwright test e2e/header.spec.ts`:

| Mutant | Exit | Seen |
| --- | --- | --- |
| M41 badge `-mt-1` → `-mt-8` | 1 | "Poke Life / Customer view", "Poke Life / Giao diện khách hàng" |
| M38 English cart breakpoint → `@max-[10rem]` | 1 | "Customer view / Cart0", "Poke Life / 0" |
| M39 Vietnamese cart rule removed | 1 | "Giao diện khách hàng / Giỏ hàng0" at vi 320 and 360 px |
| M40 the nav's `flex-wrap` removed | 1 | "Cart0 past the edge", "Giỏ hàng0 past the edge" |

**S3.** `max-w-(--container-prose)` on the four lines (`BowlBuilderPage.tsx`, `CartPage.tsx`, `MenuPage.tsx` × 2), and `iconClass('bag')` on the summary's "Add to cart". `/build` at 1440 on the dev server: the intro computes `max-width: 544px` (34rem; it was 65ch), 544 px wide, 2 lines, wrapping after "crunch." as `builder-1440.png` does; the button carries `icon-bag`. Our `/build` at 1440 beside `builder-1440.png`: saved as an image record in the live log (`captures/s3-build-1440-beside-reference.png`, not committed). The same class remains on 13d's pages (`CheckoutPage.tsx`, `PayPage.tsx`, `SignInFirst.tsx`, `AdminLayout.tsx`): theirs to change.

**N5 and N7.** `ProductCard.test.tsx` "dims only the photo of an unavailable product…", `BowlBuilderPage.test.tsx` "rings every ingredient disc with a 1 px line…", `Header.test.tsx` "cuts the signed-in name with an ellipsis at the caps measured for one row…", `MenuPage.test.tsx` "holds the screen's height under the loading line…"; the banner test now reads the link inside the banner's `<section>`.

| Mutant | Exit | Failing test |
| --- | --- | --- |
| U12 ring on the disc removed | 1 | "rings every ingredient disc…" |
| U14 the header's name caps removed | 1 | "cuts the signed-in name with an ellipsis at the caps…" |
| U18 an unavailable product dims its whole card | 1 | "dims only the photo of an unavailable product…" |
| U20 the loading line without `min-h-svh` | 1 | "holds the screen's height under the loading line…" |
| N7 the banner removed | 1 | "links the build-your-own banner to /build…" |

**Clean clone of `dda7843`** merged with `main` `6b7598c`:

| Command | Exit | Result |
| --- | --- | --- |
| `npm ci` | 0 | |
| `npm run lint` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 754 (contracts 11, domain 191, api 116, web 436) |
| `npm run build` | 0 | |
| `npm run lint` (after the build) | 0 | |
| `npm run db:reset` | 0 | |
| `npm run test:int -w @poke-life/api` | 0 | 268 passed |
| `node scripts/guards/guards.test.mjs` | 0 | 75/75 |
| `node scripts/guards/plan-scope.mjs …` | 0 | plan PR 13c, 18 changed, 0 outside |
| `npm run test:e2e` | 0 | 14 passed (the new long-name test included) |

The same run on `d061a3f` (before `dda7843`) stopped at `lint`, exit 1: `no-unnecessary-type-assertion` on the `as unknown` I had put in `MenuPage.test.tsx`'s mock; `dda7843` types it instead, and every other step there was already exit 0. The existing tests keep their assertions: the only change to an existing test file's old lines is the menu mock's session, now a hoisted variable that starts signed out.

**Live, from `npm run db:reset`** (`npm run dev`, one context, Chromium 1255): reference bowl `924 kcal`, `186,000 ₫`, Cucumber + disabled with "Max 3"; cart "Custom bowl" and "Classic Salmon", 345,000 ₫; Tab at 390: 40 stops, 0 under the bar (`scroll-padding-bottom` 104px, bar 83px); 0 targets under 44 × 44 at 390 on `/`, `/build`, `/cart`; solid actions in light and dark, 390 and 1440: `/` "Try the demo", `/` with a demo none, `/build` "Add to cart", `/cart` "Checkout"; reduced motion `0s`; header one row at 1200 and 1440 in en and vi, "Demo guest" 83 px whole, "Nguyễn Thị Minh Khai" cut at 92 and 132 px, 0 overlaps. Pass.

- Large text, `/`, `/build` (reference bowl in progress), `/cart` (2 lines) × 320, 340, 360, 375, 390 px × 100, 150, 175, 200 % × en, vi: **signed out 120 of 120, signed in 120 of 120** without sideways scroll.
- Layout shift of `/`: 390: 0.059 to 0.062; 1440: 0.016 to 0.017.
- Summary card `box-shadow`: light `rgba(92, 52, 24, 0.07) 0px 2px 6px 0px, rgba(92, 52, 24, 0.28) 0px 26px 50px -16px`; dark `rgba(8, 5, 3, 0.45) 0px 2px 6px 0px, rgba(8, 5, 3, 0.7) 0px 26px 50px -16px`. Rice and tofu discs: `rgb(234, 220, 203) 0px 0px 0px 1px`.
- Captures (records in the live log, images on codebox): 24 full pages, 3 first screens, 8 header strips, the S3 side-by-side, and B1 at 390 px with a 100-character name: `d0ce95f`'s header renders a 730 px wide page, `dda7843`'s a 390 px one with the name cut.

Logs: [live](https://github.com/KaneNguyen03/poke-life/tree/c97fd8a394c3b591bf21c03ef2b6b681facecc90/pr/61/dda7843/live-20261217T032513Z), [fix](https://github.com/KaneNguyen03/poke-life/tree/aac926ddd7dfe3ead292229a5c6d54f2aea04d76/pr/61/dda7843/fix-20261217T032513Z) (B1 tables, mutants, both clean-clone runs, the tools).


## Comment 7794809980 at 2026-12-17T04:12:21Z

https://github.com/KaneNguyen03/poke-life/pull/61#issuecomment-7794809980

@coderabbitai review

## Comment 7795312806 at 2026-12-17T04:38:44Z

https://github.com/KaneNguyen03/poke-life/pull/61#issuecomment-7795312806

@coderabbitai review

