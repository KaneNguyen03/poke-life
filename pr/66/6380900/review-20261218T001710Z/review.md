# Review 6402587512 on #66

- Reviewed commit: `63809001c3d6b33f793a99bc91ca56957e4b7615`
- Submitted: 2026-12-18T00:17:10Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 63809001c3d6b33f793a99bc91ca56957e4b7615, run in a scratch clone merged with `main` fbb50ed (the merge is a no-op: the head already contains `main`).

**Verdict: pass with conditions.** The money path, every test hook, string and accessible name, and the order page against `order-390.png`/`order-1440.png` hold, and every automated check passes at the head; four defects a visitor would see (the arrived row's text after a colour-scheme change, two rows on `highlight` after two quick updates, checkout's field errors drawn as hints, a new footer layout shift from the `min-h-svh` loading lines) and the PR's untested timeline and form rules should be fixed on this PR.

Logs (redacted; images kept as records): [qa-logs `pr/66/6380900/review-20261217T234248Z`](https://github.com/KaneNguyen03/poke-life/tree/2fed810c2e8ec1a3a4ee203026ecbb6516982983/pr/66/6380900/review-20261217T234248Z). The head did not move while I worked.

## What I ran

Clean clone from `scripts/qa/scratch.sh new 63809001…`, its own database, one heavy step at a time.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 (lockfile only; 1 low advisory, inherited) |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: 775 (contracts 11, domain 191, api 116, web 457) |
| Build, lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0: 27 files, 268 tests |
| E2E | `npm run test:e2e` | exit 0: 14 passed; `git diff origin/main...HEAD -- e2e` empty |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 86/86, exit 0 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 66` | plan PR 13d, 20 changed, 0 outside, exit 0 |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | ok, exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD --redact` | no leaks (2 commits; the merge's own diff, `091a246..8e79590`, grepped separately: nothing private) |
| CI | `gh pr checks 66`, job logs | every job passed on `6380900`; e2e 14 passed, web unit 35 files |
| Untouched paths | `git diff --stat origin/main...HEAD -- e2e eslint.config.* apps/web/src/app apps/web/src/features/{menu,bowl-builder,cart,demo}` and `shared/ui` except `StatusTimeline*` | empty |
| Comments, bare classes | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|\{/\*\|<!--)'`; bare `shadow-*`, `transition-*`, `max-w-prose` | none; only `motion-safe:transition-colors`, `shadow-(--shadow-lg)`, `max-w-(--container-prose)` ×7 |
| Existing tests | `git diff origin/main...HEAD -- '*.test.ts*' \| grep '^-[^-]'` | 6 removed lines, all imports; no assertion changed |
| Hooks | every `data-testid`, `data-field`, `data-action`, `data-status`, `data-order-id`, `data-state`, `role` in the 13d features, `main` vs head | none removed; values moved into `Detail`/`PlacedDetail` props are all passed (`field="address"`… counted); one added, `data-arrived` |

**Live scenario** (plan 13d), from `npm run db:reset`, then `npm run dev`, one browser context and one demo session (`live/`):

| Plan condition | Seen | |
| --- | --- | --- |
| Classic Salmon + the 13c bowl + two Miso soups, cash | bowl `924 kcal 186,000 ₫`; checkout total `410,000 ₫`; order page `410,000 ₫`, delivery `15,000 ₫`, `Placed`, no row highlighted on first load | pass |
| Admin moves it to Preparing (API) | `200`; Preparing shown 211 ms after the call; "Cancel order" gone | pass |
| Holds 1 s, fades over 2 s | `rgb(255, 241, 201)` to 1.03 s after the row appeared; alpha 0.94 at 1.5 s, 0.55 at 2.0 s, 0.08 at 2.5 s, 0 at 3.0 s; transition `colors \| 1s \| 2s` | pass |
| Reduced motion | next update (Out for delivery): full `highlight` at 0, 1, 2, 3.2, 5, 10 and 20 s, `transition-duration: 0s`; it ends only at the next update (Delivered: the old row clears, the new one is marked) | pass |
| Second order by card, decline | pay page `payable`, `174,000 ₫`; "The card was declined, and the order is cancelled.", "Try again" | pass |
| Captures | 151 at the head: 8 pages × 390/1440 × light/dark × en/vi, plus the highlight, the declined pay page, `/admin/login`, signed-out states, the stale-cart panel, the checkout errors, 5 and 7 orders | see S1 |
| `/orders/:id` vs the reference | differences are content (number, item order, dates, phone as stored `0900000000`, no note) and spec (the header shows the name only, decision 19); the author's classes are right for their captures. One defect, S1, shows in my dark after-update capture | S1 |
| 44 × 44 at 390, focus ring | 15 page states: every control ≥ 44 × 44 except the in-sentence links "Create one" (`/login`, 79 × 18) and "Sign in" (`/register`, 45 × 18), both inline inside a sentence; every Tab stop found `solid 3px rgb(31, 90, 166)` offset 3 px light, `rgb(140, 184, 255)` dark (the light walk of the asking-to-cancel state found no stop; its dark walk found 10, all ringed) | pass |
| One solid `brand` action per state | checkout `Place order`, stale `Confirm and place order` (Place order hidden), empty `Build a bowl`, signed out `Try the demo` with the form's "Sign in" quiet and an h2; pay `Pay`, declined `Try again`; order placed none, awaiting `Pay now`; orders none, empty `See the menu`; order page none, asking none; `/login`, `/admin/login` `Sign in`; `/register` `Create account` | pass |

**Measured beyond the plan** (`measure/`, `a11y/`, `largetext/`, `compare-*/`, `cls-*/`):

- **Money path, `main` vs head, the same probes** (`compare-main/`, `compare-head/`): identical. Cash and card `POST /api/v1/orders` with body keys `address, contactName, expectedTotalVnd, lines, paymentMethod, phone`, the same header names and an `idempotency-key`; the simulate call the same. A double click sends one order. A 5xx after the order was written, and a dropped connection, both show "Something went wrong. Try again." and the retry reuses the key. The stale-cart confirm reuses the key with the new `expectedTotalVnd` (price changed in my database mid-checkout). Keyboard alone: cart → checkout → order placed (cash), Card by arrow keys → pay by Enter, decline, cancel and keep, `/login` and `/admin/login`.
- **Cart count**: emptied when a cash order is placed and when a card order is paid; kept on the pay page and after a decline, so "Try again" returns to the same cart. Identical on `main`.
- **`/login`, `/register`**: show their form and solid action to a signed-out visitor, a demo session and a signed-in customer alike, the header showing the name and "Sign out" when signed in. Identical on `main` (`SignInPage.tsx`, `RegisterPage.tsx` unchanged).
- **Timeline cases the author did not try**: reload mid-highlight and a first load of an order with three events: nothing highlighted. A hidden tab (emulated by holding `requestAnimationFrame`, since headless Chromium keeps background pages visible): the row waits at full `highlight`, then holds 1 s and fades once shown. Two updates inside one hold: S2. Screen reader: the order page has no live region on `main` or the head, so an update is announced zero times; the accessibility tree during the highlight equals the one after it (N1).
- **What pins the highlight's times now**: `theme.test.ts` compares every token with the reference `tokens.css` (M26, hold set to 0 ms, is killed); `StatusTimeline.test.tsx:88-95` checks that the fade names both tokens under `motion-safe:` (M5, M33 killed). Nothing pins that the fade is switched on (M3) or off on first load (M1).
- **Large text**: 520 cells (the author's 400, plus `/checkout` with errors, the pay page after a decline and the order page after an update), 320–390 px × 100–200 % × en/vi, signed in and out: none scrolls sideways.
- **Shadows**: computed `box-shadow` light `rgba(92, 52, 24, …)`, dark `rgba(8, 5, 3, …)` on the checkout form card, the order summary (`--shadow-lg`), the order-placed details, the timeline and items cards, the list card, the pay and declined cards and the sign-in card; panels (demo entry, details) none; choice cards no shadow (selected: 1 px `brand` border and 1 px inset ring).
- **Contrast** (light / dark): highlighted row word 14.26 / 9.54, "by" and time 5.84 / 5.59; at alpha 0.55 15.03 / 11.59 and 6.15 / 6.80; badges Awaiting 13.47 / 12.83, Placed 13.47 / 12.83, Preparing 8.93 / 9.96, Out for delivery 13.18 / 11.33, Delivered 5.96 / 7.59, Cancelled 5.34 / 6.74; selected choice name 13.18 / 11.33 and note 5.39 / 6.64; demo note 13.47 / 12.83; "Not paid yet" 13.47 / 12.83; quiet "by" 6.56 / 8.36; stale text 14.26 / 9.54; order number link 6.65 / 8.25. The disabled submit is 60 % opacity (exempt). After a scheme change, see S1.
- **Forms**: payment choice is one `group "Payment"` with `radio "Cash on delivery" [checked]` and `radio "Card (simulated)"`; arrow keys move and check. Invalid fields get `aria-invalid`, a 2 px `danger` border and an `aria-describedby` message; focus stays on the submit button on submit, on `main` and the head alike. The message's look: S3.
- **Reduced motion**: a card `0s`, a header button `0.2s` → `0s`.
- **`SessionCheck`**: the menu's demo panel signed out and with a demo, 390 and 1440: font 14 px / 18.9 px, same box, same screenshot sha256 in 4 of 4 on `main` and the head. N5 for the admin home.
- **Layout shift**: S4.
- **Breaks per CI job**: an unused variable in `StatusTimeline.tsx` fails `npm run lint -w @poke-life/web` (exit 1, `'unusedBreak' is assigned a value but never used`); a type error fails typecheck (exit 2, TS2322); a broken import fails the build (exit 1); unit and e2e below.

**Mutation run** (35 single changes, web unit suite `npx vitest run`, baseline 457 passed; each restored, `mutants/`):

| id | change | result |
| --- | --- | --- |
| M1 | `useArrivedEvent` starts with `seen: []`: the newest event highlighted on every first load | **survived** |
| M2 | `bg-highlight` dropped from the arrived row | killed (2) |
| M3 | the two-frame effect never sets `fading`: the highlight never fades | **survived** |
| M4 | `bg-highlight` only under `motion-safe:` (dropped under reduced motion) | killed (2) |
| M5 | hold delay removed from the fade | killed |
| M6 | "Cancel order" still shown at Preparing | killed (2) |
| M7 | "Try again" missing after a decline | killed (2) |
| M8, M9 | order page total, checkout total shown without the delivery fee | killed, killed |
| M10 | default payment `initial="SIMULATED_CARD"` (`main`'s line) | **survived**, and no e2e path relies on the default |
| M11 | `data-testid="cart-stale"` renamed | survived unit; **killed by e2e** (`ordering.spec.ts`, 2 failed) |
| M12 | "Place order" renamed | killed |
| M13 | `data-action="confirm-cancel"` renamed | survived unit; **killed by e2e** (`orders.spec.ts`, 1 failed) |
| M14 | the sign-in form beside the demo keeps its h1 (two h1) | **survived** |
| M15 | signed-out `/orders/:id` loses its h1 | **survived** |
| M16, M17 | `min-h-svh` off "Loading your orders…" / "Loading your order…" | survived, survived |
| M18, M19 | the badge's wrap removed on the list / the order page | survived, survived |
| M20 | `SessionCheck`'s `text-sm` removed | **survived** |
| M21 | the radio loses `aria-labelledby` (its name becomes label plus note) | **survived** |
| M22 | `transition-colors` → `transition-[background-color]` (S1's fix) | survived, as it should |
| M23 | "See this order" dropped from a cancelled order-placed page | survived |
| M24 | `DemoEntry` loses `empty:hidden` | survived |
| M25 | the `CART_STALE` panel back on `danger-soft` | **survived** |
| M26 | `--duration-highlight-hold: 0ms` in `theme.css` | killed (`theme.test.ts`) |
| M27 | the rewritten `Choice` checks the other method by default | **survived** |
| M28, M29 | a second solid: orders "Pay now", order-placed "See this order" | killed, killed |
| M30 | "Pay" made quiet (the one action taken away) | killed |
| M31 | the order summary's shadow as bare `shadow-lg` | killed (#64's guard) |
| M32 | the pay card's measure as `max-w-prose` | survived |
| M33 | the fade outside `motion-safe:` | killed |
| M34 | the details panel without `sm:grid-cols-2` | survived |
| M35 | the arrived row keeps the check marker | killed |

Each one-main-action test turns red when a second solid is added (M28, M29) and when the one is taken away (M30, M7, M12), as the author's 20 mutants also show.

## Blockers

None.

## Should fix

**S1. A colour-scheme change leaves the arrived row in the old scheme's colours for up to 3 s: the status word disappears.** `apps/web/src/shared/ui/StatusTimeline.tsx:42` puts `motion-safe:transition-colors` (colour, background, border… with the 1 s delay and 2 s duration) on the row, and the classes stay for the life of the page. The status word (`<strong data-field="event-status">`) inherits the row's `color`, so it waits 1 s and then fades to the new ink, while every other row switches at once. Measured (`probe-scheme/01-scheme-switch.json`), light → dark 4 s after the fade ended: the status word stays `rgb(42, 31, 26)` on the dark card `rgb(38, 32, 25)` (about 1:1) at 0.05, 0.3 and 0.9 s, `rgb(140, 130, 123)` at 2.0 s, `rgb(248, 240, 230)` only at 3.2 s. During the hold it is worse in another way (`measure/09-highlight-full-contrast.json`): the row keeps the light `#fff1c9` (its transition started from that value) while "by the restaurant" and the time switch to the dark `#c9b8a8`: 1.71:1. My capture `captures/order-after-390-dark-vi.png`, taken the plan's way (one context, switching scheme), shows the row as "bởi nhà hàng" with no status word. The author's after-update captures show the highlight static, so they could not show it. Fix: fade only an overlay's opacity (for example a `before:` layer in `bg-highlight` whose opacity transitions), so a scheme change repaints at once; `motion-safe:transition-[background-color]` alone (M22: the suite stays green) removes the invisible status word but not the light highlight under dark text during a hold.

**S2. Two updates inside one hold leave two rows on `highlight`.** When the next event arrives, `StatusTimeline.tsx:69` drops `bg-highlight` and the fade classes together; `transition-property` falls back to `all`, and the running background transition's end value (transparent) equals the new value, so by CSS Transitions it is not cancelled and the old row keeps fading on its old schedule. Measured twice: Preparing, then Out for delivery 0.8 s later (`repro-two-updates/01-two-updates-gap-800.json`): the Preparing row, no longer marked, is full `rgb(255, 241, 201)` 0.05 s after the new event arrives, 0.94 at 0.6 s, 0.41 at 1.2 s, clear at 2.4 s, while Out for delivery is full; with a 0.4 s gap (`a11y/19-two-updates-in-one-hold.json`) the old row is still 0.92 a second later and clears at 2.7 s. §7.4.6: "The event that just arrived sits on `highlight`". In the demo the reader is the admin and can click through statuses that fast. Under reduced motion the old row clears at once. Fix: give a row that is not the arrived one `transition-none` (it cancels the running transition), or remove the overlay of S1 with the mark.

**S3. Checkout's field errors are drawn as hints, not as §7.4.6's error.** `apps/web/src/features/checkout/CheckoutPage.tsx:173-174` returns the error message from `hint()`, and `:202`, `:212`, `:221` and `:227` pass it as `hint`, which `Field` (`shared/ui/Field.tsx:29-33`) and `TextArea` draw `text-xs text-muted` with no icon; `Field`'s own `error` (`text-sm text-danger` with the info icon) is unused. Measured (`measure/05-checkout-errors.json`, `captures/checkout-errors-390-light-en.png`): with an invalid phone and address, `aria-invalid` and the 2 px `danger` border are there, but the message is `#6b5a4e` at 13 px, the same as the hint beside it. §7.4.6 Form field: "Error: 2 px `danger` border, `aria-invalid="true"`, and the message below with an icon"; §7.4.9: "an error has its text, icon and `aria-invalid`". 13d's Change restyles "the form fields … of §7.4.6"; the wiring is `main`'s (`compare-main/` identical), and no test reads these messages. Fix: pass the message as `error` (keep the phone's fixed hint as `hint`), for the text area too.

**S4. The `min-h-svh` loading lines add a footer layout shift that `main` does not have.** The shell already pins the footer to the bottom (`apps/web/src/app/Shell.tsx:8`, `flex min-h-screen flex-col`; `:18`, `main` is `flex-1`), so on `main` a page shorter than the screen does not move the footer. `min-h-svh` on "Loading your orders…" (`apps/web/src/features/orders/OrdersPage.tsx:138`), "Loading your order…" (`OrderPlacedPage.tsx:50`) and the session and catalogue lines (`SignInFirst.tsx:21`, `CheckoutPage.tsx:309`, `:439`) makes the page taller than the screen while loading, so the footer rises into view when the short content arrives. Measured signed in, fresh load, 2 s after network idle, median of 3, with the same fixed delays on both (session refresh +300 ms, order reads +500 ms; without them this idle host answers before the first paint), dev server and production build alike, the 7-order row on the production build only (`cls-main/`, `cls-head/`):

| Page | `main` 390 | head 390 | `main` 1440 | head 1440 |
| --- | --- | --- | --- | --- |
| `/orders`, 1 order | 0.0893 (header row 0.0892) | **0.1355** (header row 0.0979 + footer 0.0375) | 0.0025 | 0.0149 (footer 0.0124) |
| `/orders/:id` | 0.0934 (header 0.0892 + footer 0.0041) | 0.0980 (header 0.0979) | 0.0025 | 0.0117 (footer 0.0092) |
| `/orders`, 7 orders | 0.1003 (footer 0.0109) | 0.0980 | 0.0025 | 0.0149 (footer 0.0124) |

So the footer's 0.0375 on `/orders` is new on this head, and the demo's usual case (one order, a phone) goes from 0.089 to 0.136, past the 0.1 "good" line. The header row's share is `main`'s (0.0892), as the body says, though the full-screen loading line it pushes raises it to 0.0979. The lines help only when the final page is taller than the screen (7 orders at 390). Fix: drop `min-h-svh` from these lines, or reserve less than a screen; and name what is left in the body.

**S5. The PR's own new rules have no test.** Each of these survived the web suite (table above), and none is reached by the e2e:
- M1, `StatusTimeline.tsx:35`: the hook's first-load state. The test "marks nothing before the first update" drives `afterUpdate()` with its own starting state, so `useArrivedEvent` starting from `[]` (every order page opening with its newest event highlighted) stays green.
- M3, `StatusTimeline.tsx:47-55`: the two-frame switch. Only the class constant is tested (`StatusTimeline.test.tsx:88-95`), so a fade that never starts stays green. This is CodeRabbit's one finding on this head (Minor, `StatusTimeline.test.tsx:95`), and it is right.
- M27, `apps/web/src/features/checkout/fields.tsx:61`, in the rewritten `Choice`, and M10, `CheckoutPage.tsx:233`: a flipped default payment method changes what checkout sends, and every e2e path checks a method explicitly (`e2e/fixtures.ts:191`, `ordering.spec.ts:197`, `:240`, `:286`).
- M14 and M15, `apps/web/src/features/auth/AuthForm.tsx:35` and `apps/web/src/features/orders/OrderPage.tsx:285`: one h1 per page and state (§7.4.9), which this PR rearranged.
- M20, `apps/web/src/features/auth/SessionCheck.tsx:19`: the session line's size, which the brief asked to pin; the menu's `*:last:text-sm` hides its removal.
- M21, `fields.tsx:62`: the radios' names now come from `aria-labelledby`; the tests match "Cash on delivery" as a substring, so a name of label plus note would pass.
- M25, `CheckoutPage.tsx:245`: the `CART_STALE` panel on `highlight`, a plan-named change.

Fix: a hook test that renders the timeline, rerenders with one more event and checks the first render (jsdom with fake timers would also see the two-frame switch and the fade class), an assertion that Cash on delivery is checked by default, an h1 count per state, and exact-name radio queries.

## Notes

**N1. A live update is announced zero times.** The order page has no live region on `main` or the head (only the header's cart link is `aria-live`); no mutation lands inside one when the status changes, and the accessibility tree during the highlight equals the one after it, so the highlight adds nothing (`a11y/23-screen-reader.json`). Not this PR's, and no section asks for it; worth a later PR (WCAG 4.1.3).

**N2. `whitespace-normal!` is the repository's first important modifier** (`OrdersPage.tsx:89`, `OrderPage.tsx:128`). It reaches only these two badges; `statusBadgeClass` (`shared/ui/classes.ts:53-55`) keeps `whitespace-nowrap`, so PR 14's orders board meets the same long-word problem. A wrap option on `statusBadgeClass`, in the PR that may edit `shared/ui`, would retire the `!`.

**N3. `DemoEntry` copies the menu's demo panel.** `SignInFirst.tsx:10-15` and `MenuPage.tsx:159-160` each draw `panelClass` around `DemoPanel`, so a later change to the panel is made twice. The three extractions (`EmptyCheckout`, `OrderPlacedScreen`, `DemoEntry`) are inside 13d's paths and move no behaviour (all requests and states identical to `main`).

**N4. `/orders` at 1440 with one order** is one card at the left of a three-column grid (`OrdersPage.tsx:66`, `xl:grid-cols-3`); with 3, 5 and 7 orders it fills rows of three (`captures/orders-5-1440-light-en.png`, `orders-7-1440-light-en.png`). That is how the grid shows one item, not a §7.4 defect. Taste: the badge sits top right for "Placed" but drops under the date for longer words, so cards in one row differ.

**N5. `SessionCheck`'s wrapper `text-sm` (`SessionCheck.tsx:32`) also reaches the admin home** through `AdminLayout`: the wrapper computes 14 px instead of 16 px, but its button and result line already set 14 px and keep their size and box (`compare-*/09-admin-home-session-check.json`). No visible change; the wrapper class is redundant. The menu's panel is identical (sha256 4 of 4) and its `*:last:text-sm` (`MenuPage.tsx:160`) is harmless.

**N6. Pre-existing: the order page while loading or not found has no h1** (`OrderPlacedPage.tsx:43-53`, `OrderPending`); every other page and state of this PR has exactly one (`live/`). On `main` the same. The signed-out `/orders/:id` h1 "Your orders" matches its intro, "Start a demo or sign in to see your orders."

**N7. Vietnamese.** The timeline's first row, "Đã đặt tự động", is `order.status.PLACED` then `order.by.system`, both `main`'s strings in `main`'s order; it reads right ("Placed automatically", "Đang chuẩn bị bởi nhà hàng"). The two new notes read naturally; "Thanh toán thử" beside the label "Thẻ (mô phỏng)" uses two words for "simulated" ("Thanh toán mô phỏng: không trừ tiền thẻ thật." would match). No existing string changed or removed.

**N8. The author's account.** The body's figures match the diff and my runs (1,116 = +862 −254; 328 test lines; 775 / 457; 268; 14; 86/86; 0 outside; 28 lines, the fixed headings in order). The second comment says the merge "keeps this PR's card": the merge already switched `AuthForm.tsx` to `cardClass()`, with the same three classes, and `6380900` changes no rendered class at all (`cardClass()` is exactly the `rounded-xl bg-surface shadow-(--shadow-md)` it replaced). The merge resolved `AuthForm.tsx` to both sides' intent. Of what the author left unverified, I ran the stale-cart panel live, captured the head and `/admin/login`, and found the arrived-event hook untested (S5). No private detail in the commits, the body, the comments or the saved logs (ports redacted, documentation addresses only).

**N9. Smaller.** `OrderPage.tsx:105` uses `break-words` where the rest of the PR uses `wrap-break-word` (same CSS, Tailwind 4's older name). Survivors with no S5 entry: M16/M17 (S4 questions the lines themselves), M18/M19 (the badge wrap), M23 ("See this order" on a cancelled order-placed page), M24, M32 (`max-w-prose`), M34 (the details panel's two columns).

## Not verified

- A real background tab: headless Chromium keeps background pages `visible` and runs `requestAnimationFrame`, so I emulated a hidden tab by holding it.
- A screen reader: I checked live regions and the accessibility tree, not spoken output.
- The e2e against mutants other than M11 and M13.
- Every one of the 140 captures by eye: I compared the order page with both references and contact sheets of each other page (light, dark, en, vi, 390, 1440), not each image.
- The native radio's ring contrast in dark mode (pixels), and 13a's unselected choice-card edge (`line`).
- Layout shift without fixed delays depends on host load (the head measured near 0 at 390 on an idle host); the comparison uses the same delays on both.

## Checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | `plan-scope.mjs --pr 66`: plan PR 13d, 20 changed, 0 outside |
| `tests_added` | fail | the one-main-action tests and the badge, timeline-mark and Cancelled tests are there; the first-load state, the fade switch, the session line's size, one h1, the default payment and the stale panel's look are not (S5) |
| `failing_first` | pass | the author's 20 mutants each red (`mutants/summary.json` on `qa-logs`); I made 15 of 35 fail myself |
| `no_comments` | pass | no added comment in the diff, CSS and JSX included |
| `no_secrets` | pass | gitleaks over `origin/main..HEAD`: none; every commit, the merge's diff, the body, both comments and the saved logs grepped: nothing private |
| `live_scenario` | pass | ran at the head from `npm run db:reset`: every plan condition holds (`live/`); the capture comparison found S1 |

```json
{
  "verdict": "pass with conditions",
  "commit": "63809001c3d6b33f793a99bc91ca56957e4b7615",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the fade's transition-colors keeps the arrived row in the old scheme's colours for up to 3 s after a colour-scheme change; the status word disappears",
      "evidence": [
        { "file": "apps/web/src/shared/ui/StatusTimeline.tsx", "line": 42 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/2fed810c2e8ec1a3a4ee203026ecbb6516982983/pr/66/6380900/review-20261217T234248Z/probe-scheme/01-scheme-switch.json" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "two updates inside one hold leave the previous row on highlight until its old fade ends",
      "evidence": [
        { "file": "apps/web/src/shared/ui/StatusTimeline.tsx", "line": 69 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/2fed810c2e8ec1a3a4ee203026ecbb6516982983/pr/66/6380900/review-20261217T234248Z/repro-two-updates/01-two-updates-gap-800.json" }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "checkout's field errors are drawn as muted hints with no icon, not as the §7.4.6 error",
      "evidence": [
        { "file": "apps/web/src/features/checkout/CheckoutPage.tsx", "line": 173 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/2fed810c2e8ec1a3a4ee203026ecbb6516982983/pr/66/6380900/review-20261217T234248Z/measure/05-checkout-errors.json" }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "the min-h-svh loading lines add a footer layout shift main does not have; /orders at 390 goes from 0.089 to 0.136",
      "evidence": [
        { "file": "apps/web/src/features/orders/OrdersPage.tsx", "line": 138 },
        { "file": "apps/web/src/features/orders/OrderPlacedPage.tsx", "line": 50 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/2fed810c2e8ec1a3a4ee203026ecbb6516982983/pr/66/6380900/review-20261217T234248Z/cls-head" }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "the PR's own rules have no test: first-load highlight, the fade switch, default payment, one h1, the session line's size, radio names, the stale panel's look",
      "evidence": [
        { "file": "apps/web/src/shared/ui/StatusTimeline.tsx", "line": 35 },
        { "file": "apps/web/src/shared/ui/StatusTimeline.tsx", "line": 50 },
        { "file": "apps/web/src/features/checkout/fields.tsx", "line": 61 },
        { "file": "apps/web/src/features/auth/AuthForm.tsx", "line": 35 },
        { "file": "apps/web/src/features/auth/SessionCheck.tsx", "line": 19 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/2fed810c2e8ec1a3a4ee203026ecbb6516982983/pr/66/6380900/review-20261217T234248Z/mutants" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "a live status update is announced zero times; no live region on main or the head", "evidence": [] },
    { "id": "N2", "severity": "note", "title": "whitespace-normal! is the first important modifier; statusBadgeClass keeps nowrap for PR 14", "evidence": [] },
    { "id": "N3", "severity": "note", "title": "DemoEntry copies the menu's demo panel wrapper", "evidence": [] },
    { "id": "N4", "severity": "note", "title": "one order at 1440 is the grid's first cell; badge placement varies by word length", "evidence": [] },
    { "id": "N5", "severity": "note", "title": "SessionCheck's wrapper text-sm reaches the admin home with no visible change", "evidence": [] },
    { "id": "N6", "severity": "note", "title": "pre-existing: no h1 while the order page loads or is not found", "evidence": [] },
    { "id": "N7", "severity": "note", "title": "Vietnamese strings read right; two words for simulated", "evidence": [] },
    { "id": "N8", "severity": "note", "title": "the author's account matches; the merge already took cardClass(), the last commit changes no class", "evidence": [] },
    { "id": "N9", "severity": "note", "title": "break-words vs wrap-break-word; survivors with no S5 entry", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope.mjs --pr 66: plan PR 13d, 20 changed, 0 outside" },
    "tests_added": { "result": "fail", "reason": "first-load state, fade switch, session line's size, one h1, default payment and the stale panel's look have no test (S5)" },
    "failing_first": { "result": "pass", "reason": "the author's 20 mutants each red; 15 of my 35 failed the suite" },
    "no_comments": { "result": "pass", "reason": "no added comment in the diff, CSS and JSX included" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD clean; commits, merge diff, body, comments and saved logs grepped: nothing private" },
    "live_scenario": { "result": "pass", "reason": "ran at the head from npm run db:reset; every plan condition holds; the capture comparison found S1" }
  }
}
```

Verdict: pass with conditions

