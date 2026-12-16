## Why

Kane judged the working app ugly and picked "Market Table" (decision 17). This is plan PR 13c: the three pages a visitor meets first, the menu, the bowl builder and the cart, now look like that mockup. 13d copies the patterns set here.

## What changed

- Menu: hero with Classic Salmon on the mango shape; demo panel ("Try the demo" solid, "Open admin view" quiet); build-your-own banner with drawings and a brand-quiet "Build a bowl"; bowl cards with overlapping photos; side cards. The loading line keeps the menu's height, so the footer no longer jumps.
- Builder: start-from buttons with 28 px photos, numbered steps, ingredient cards (selected with check badge, "Max 3", unavailable, one diet tag, a 1 px `line` ring on the disc), a sticky summary card from 1024 px and a bottom bar below it with `scroll-padding-bottom`.
- `Stepper` moves to `shared/ui/Stepper.tsx` (44 px round buttons, labels and `data-action`s unchanged); the cart uses it. Cart: 48 px photo or the bowl's drawings per line, totals card, "Checkout" the one main action.
- Header (decision 19): the name alone, cut with an ellipsis, "Signed in as" for screen readers only, no email; one row from 1200 px. While the session is checked, the "Sign in" pill's place is held (the old text wrapped the row and shifted the page). The cart label may wrap at 200 % text.
- `e2e/header.spec.ts` closes S1 of #56's review: it also measures the slot badge and the name, runs in English and Vietnamese, adds 390 px at 200 % text, and fails on an item past the edge.

## Tradeoffs

- Size: 1,021 lines, 421 over 600: the restyle the plan expected (~850) plus 232 lines of tests. Not split, as the brief asks.
- Name cap, measured live: in Vietnamese at 1200 px with "Demo guest" (83 px) the row has 18 px spare, so 101 px at most; from 77.5rem (the page width) 141 px. Cap: 5.75rem (92 px) from 1200 px, 8.25rem (132 px) from 77.5rem. Nothing else in the header was narrowed. Debt: the caps fit today's strings; a new locale or longer nav label needs a new measure (`Header.tsx`).
- Dark shadows: my classes read the variable (`shadow-(--shadow-md)`). The menu's bowl and side cards use 13a's `cardClass` (`shared/ui/classes.ts`), whose `shadow-md` keeps its light value in dark; the separate shadow PR fixes it. No other page here shows it.
- Layout shift left on `/` (0.06 at 390): the demo panel appears once the session check answers, and the fonts swap in.
- The header e2e case allows one pair: the wordmark link's 44 px box over the slot badge, which takes no pointer events by design.

## Blast Radius

Web only: `/`, `/build`, `/cart` and the header. Routes, flows, every `data-*`, role, label and string the tests read stay; 10 new strings (diet tags, "Max {max}"), no package.

## Verification

Clean clone and live run on 39fdaaa; d0ce95f then adds only tests (CodeRabbit's banner point and three like it), green locally (web 429, lint, typecheck) and in CI. Commands, exit codes and tables in [the comment](https://github.com/KaneNguyen03/poke-life/pull/61#issuecomment-7643808101); logs: [live](https://github.com/KaneNguyen03/poke-life/tree/d3d3b997727b8f0d707d4cebdb7a39c96bad67c3/pr/61/39fdaaa/live-20261212T035015Z), [build](https://github.com/KaneNguyen03/poke-life/tree/d5215c0740097176ff1db6ca4f0dd1874afa17d6/pr/61/39fdaaa/build-20261212T035015Z).

- Clean clone merged with `main`: `npm ci`, `lint`, `typecheck`, `npm test` (744, web 426), `build`, `lint`, `db:reset`, `test:int` (268), guards self-test (75/75), `test:e2e` (13 passed): exit 0. Scope and title guards: exit 0.
- Red runs: M38, M39 and M40 each fail the header case (local, not pushed); ten unit mutants (stepper at 1 and at max, "Max 3", tag order, the hidden "Signed in as", the email, the banner link, the hero, a solid "Open admin view", the held Sign in place) fail theirs.
- Live, from `npm run db:reset`: reference bowl 924 kcal, 186,000 ₫, Cucumber + disabled with "Max 3"; 40 Tab stops at 390, none under the bar; no target under 44 × 44 at 390; one solid action per state ("Try the demo", none once a demo runs, "Add to cart", "Checkout"), light and dark; reduced motion: card and button `0s`; header one row, no overlap, at 1200 and 1440, both languages, "Demo guest" whole and "Nguyễn Thị Minh Khai" cut. Pass.
- Added by the brief: large text 120 of 120 cells without sideways scroll; layout shift of `/` 0.186 → 0.059–0.062 at 390, 0.057–0.100 → 0.017 at 1440; summary card `box-shadow` light `rgba(92, 52, 24, …)`, dark `rgba(8, 5, 3, …)`; rice and tofu discs `rgb(234, 220, 203) 0 0 0 1px` in light.
- Against the reference: content (product and ingredient order, cart count), spec (sides' own photos, Teriyaki photo, `line-strong`, side cards radius lg at 1440), later (dark shadow of 13a's cards). No defect. The cart has no reference: checked against §7.4.6.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

