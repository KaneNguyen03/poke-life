# Diff reading (head 6380900)

Verification so far (scratch <clone>, merge with main = no-op, head contains fbb50ed):
- npm ci exit 0; lint exit 0; typecheck exit 0; test exit 0 (11+191+116+457=775); build exit 0.

Test files: 6 removed lines, all import lines (verified by grep '^-[^-]'). New tests only added.

## Candidate findings / things to measure
- StatusTimeline: useArrivedEvent initial {seen: events, arrived:null}; tests drive afterUpdate() directly with their own initial state -> a mutant in useArrivedEvent's initial (seen: []) may survive (highlight on first load).
- ARRIVED_FADE test checks only the constant, not that useFadeAfterMount applies it -> mutant "fade never switched on" likely survives.
- rAF-based switch: in a background tab rAF pauses -> highlight holds until visible, then 1s+2s. measure.
- Reduced motion: bg-highlight stays until next update (spec says so); never ends for final status.
- No aria-live on order page, main and head: SR hears nothing on update (pre-existing, not specified) -> Note.
- /orders/:id signed out: new h1 "Your orders" (orders.title) wrapper in OrderPage; AuthForm besideDemo -> h2. Not pinned by a test (SignInFirst rendered alone).
- Status badge: whitespace-normal! on OrdersPage and OrderPage; min-h-8.5 + before:size-4 on order page.
- dd uses `break-words` (OrderPage Detail) - check Tailwind 4 still generates it.
- CART_STALE panel bg-highlight: check content (only text, links, main action allowed).
- OrderSummary aside: rounded-xl bg-surface shadow-(--shadow-lg) (not cardClass) - summary card -> spec allows shadow-lg.
- /orders grid md:2 xl:3 cols: one order at 1440 = one card ~1/3 width at left.
- Order number link on /orders: min-h-11 min-w-11, underline only on can-hover hover.
- OrderPlaced: toOrder now quiet button link with arrow; in each branch.
- Choice radios: aria-labelledby label span + aria-describedby note.
- SessionCheck: text-sm on signed-out line and on signed-in wrapper div.
- AuthForm: card max-w-md; Heading h2 beside demo; submit quiet beside demo.
- Commits: 3 (091a246, merge 8e79590, 6380900). Author email is the owner's own git identity (as on main).
