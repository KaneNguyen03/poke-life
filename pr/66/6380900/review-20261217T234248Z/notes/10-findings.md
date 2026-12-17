# Findings (draft, with evidence)

## F1 (Should-fix candidate): the fade's transition-colors also delays the arrived row's text colour on a scheme change
- apps/web/src/shared/ui/StatusTimeline.tsx:42-43 ARRIVED_FADE uses motion-safe:transition-colors (color, background-color, border-color, ...) with delay 1s, duration 2s, and the classes stay on the row for the life of the page.
- The status word (<strong data-field="event-status">) and reason inherit `color` from the li; they have no colour of their own.
- probe-scheme/01-scheme-switch.json: after light->dark switch, 4 s after the fade ended:
  strong rgb(42,31,26) on card rgb(38,32,25) at 51, 301, 901 ms (about 1:1), rgb(55,45,39) at 1.5 s, rgb(140,130,123) at 2.0 s, rgb(248,240,230) only at 3.2 s. The non-arrived row's strong switched at once.
- My capture captures/order-after-390-dark-vi.png shows the row with "bởi nhà hàng" and no status word.
- Author's captures were taken with the highlight static, so they could not show it.
- Fix: motion-safe:transition-[background-color] (only the background fades), or give the strong its own text-ink.

### F1 addendum: a scheme switch during the hold
- measure/09-highlight-full-contrast.json: row arrived, read light, switch to dark 400 ms later: the row's bg is still the light highlight #fff1c9 (its transition started from the light value) while "by the restaurant" and the time switched at once to dark muted #c9b8a8: 1.71:1. Status word still light ink.

## F2 (Should-fix): checkout field errors are drawn as hints (muted text-xs, no icon), not as §7.4.6's error
- apps/web/src/features/checkout/CheckoutPage.tsx:173-174 `hint()` returns the error message; :202, :212, :221 pass it as `hint`, so Field (shared/ui/Field.tsx:29-33) draws it `text-xs text-muted` with no icon; Field's own `error` prop (danger, info icon, `-error` id) is unused.
- measure/05-checkout-errors.json: invalid phone+address: aria-invalid, 2px danger border, message linked by aria-describedby, colour #6b5a4e (muted) 6.56:1; captures/checkout-errors-390-light-en.png.
- §7.4.6 Form field: "Error: 2 px danger border, aria-invalid, and the message below with an icon"; §7.4.9 "an error has its text, icon and aria-invalid". No test reads these messages (grep of checkout tests and e2e: none).
- Plan 13d Change: "the form fields ... of §7.4.6". Main wired it the same way; the restyle left it.
- Focus after submit with invalid fields: stays on the submit button (BUTTON) at head. Compare main.

## Measured fine (head)
- Shadows: checkout form card, order summary (shadow-lg), order-placed details, timeline card, items card, list card, pay card, declined card, sign-in card: light rgba(92,52,24,..), dark rgba(8,5,3,..). Demo entry panel: none. Choice cards: no box shadow; selected = 1px brand border + 1px inset brand ring.
- Contrast (light/dark): selected choice name 13.18/11.33, note 5.39/6.64; unselected note 6.56/8.36; demo note 13.47/12.83; highlight row full: word 14.26/9.54, by+time 5.84/5.59; half-fade (a 0.55): 15.03/11.59 and 6.15/6.8; badges: Awaiting 13.47/12.83, Placed 13.47/12.83, Preparing 8.93/9.96, OFD 13.18/11.33, Delivered 5.96/7.59, Cancelled 5.34/6.74; Not paid yet 13.47/12.83; quiet by 6.56/8.36; stale text 14.26/9.54; declined text 16.03/14.27; number link 6.65/8.25.
- Stale panel live (price of miso-soup +2000 in DB mid-checkout): role alert, bg highlight, radius 16px, only text + "Confirm and place order" (solid), Place order hidden; both POST /orders carry the same idempotency-key, expectedTotalVnd 201000 -> 203000; price restored.
- Payment group: group "Payment", radios named "Cash on delivery"/"Card (simulated)" [checked]; ArrowDown moves+checks SIMULATED_CARD, ArrowUp back.
- Reduced motion: card 0s, header button 0.2s -> 0s.
- /orders 7 orders at 768: 2 columns of 344 px.

## F3 (Should-fix): a second update inside the hold leaves the previous row on highlight until its own fade ends
- a11y/2x-two-updates-in-one-hold.json: PREPARING arrives at 64 ms, OUT_FOR_DELIVERY at 529 ms. The Preparing row loses data-arrived and its classes, but keeps rgb(255,241,201) to ~1.1 s, 0.918 at 1.6 s, 0.004 at 3.0 s, clear at 3.2 s; OFD full meanwhile. Two rows on highlight for ~2.5 s.
- Cause: StatusTimeline.tsx:68 drops bg-highlight and ARRIVED_FADE together; the running background transition (end value transparent) equals the after-change value (transparent), and the default transition-property `all` still matches, so per CSS Transitions the running transition is not cancelled and finishes on its old schedule.
- Under reduced motion no transition, so the old row clears at once (live 08-reduced-next-update.json).
- Spec §7.4.6: "The event that just arrived sits on highlight". Unit tests cannot see it (SSR markup).
- Fix: give a non-arrived row transition-none (cancels), or key the fade on the arrival.

## Other edge cases (head)
- Reload mid-highlight: after reload 0 arrived rows, nothing highlighted (a11y reload-mid-highlight).
- First load of an order with 3 events: 0 arrived, nothing highlighted.
- Hidden tab: headless reports background page visible and rAF runs, so emulated by holding rAF: full highlight for 6 s while held, then full to ~0.9 s, 0.933 at 1.5 s, 0.525 at 2.0 s, clear at 3.2 s after release (probe2).
- Screen reader: no live region on the order page besides the header cart link; no mutation inside a live region on update; aria snapshot during highlight == after fade (highlight adds nothing). Same on main (no aria-live in OrderPage on main). Status change is not announced at all: pre-existing, not specified.
- Touch at 390: only "Create one" (79x18, /login) and "Sign in" (45x18, /register), both inline links in a sentence; "Skip to content" 1x1 sr-only. Every other control >= 44x44 on 17 page states.
- Focus ring: every Tab stop solid 3px rgb(31,90,166) offset 3px light, rgb(140,184,255) dark, on 17 page states.
- Keyboard: cart->checkout->Place order->order placed (cash) by Tab/Enter; card: ArrowDown to Card, Tab to Place order, Enter, Pay by Enter -> order placed PLACED; decline by Enter; cancel/keep by Enter; /login and /admin/login sign-in by keyboard -> / and /admin; register submit by Enter -> server refusal "Registration is switched off on this site." shown with icon.

## F4 (Should-fix): the min-h-svh loading lines add a footer shift where main has none
- Shell.tsx:8/18 pins the footer to the bottom (flex min-h-screen flex-col; main flex-1), so on main a short page has no footer shift.
- min-h-svh on "Loading your orders…" (OrdersPage.tsx:138), "Loading your order…" (OrderPlacedPage.tsx:50), session/checkout loading lines makes the page taller than the screen while loading; when short content arrives the footer rises into view.
- CLS, signed in, fresh load, 2 s after network idle, median of 3, same fixed delays on both (refresh +300 ms, GET orders +500 ms), dev and production builds give the same figures:
  | page | main 390 | head 390 | main 1440 | head 1440 |
  | /orders (1 order) | 0.0893 (header row 0.0892, footer 0) | 0.1355 (header row 0.0979 + footer 0.0375) | 0.0025 | 0.0149 (footer 0.0124) |
  | /orders/:id | 0.0934 (header 0.0892 + footer 0.0041) | 0.0980 (header 0.0979) | 0.0025 | 0.0117 (footer 0.0092) |
  | /orders (7 orders) | 0.1003 (footer 0.0109) | 0.0980 | 0.0025 | 0.0149 (footer 0.0124) |
- Without delays on the idle local API the shifts mostly vanish on head (requests finish before first paint); main plain 0.0893/0.0934 at 390 (cls-main 01-cls-dev.json); timing-dependent, so the delayed runs are the comparison.
- Answer to the brief: the footer's 0.0375 on /orders is new on this head (main: 0). The header row's 0.098 is main's (0.0892 on main), enlarged to 0.0979 because the full-screen loading line is what it moves.
- /orders at 390 with one order (the demo's usual case) goes from 0.089 to 0.136, past the 0.1 "good" line. Helps only when the list is taller than the screen (7 orders at 390: 0.1003 -> 0.098).
