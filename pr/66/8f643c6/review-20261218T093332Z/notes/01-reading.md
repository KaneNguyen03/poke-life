# Re-review of #66 at 8f643c622e340cd89ba7487e8719a78fd55a3cd9 (main 8acedf3)

Scratch: <scratch> (clone merged with main: no-op, head contains main).

## Merge d6306b1
- `diff <(git diff d6306b1^1 d6306b1) <(git diff fbb50ed 8acedf3)`: IDENTICAL. 21 files, all evals/, scripts/, docs/quality; no apps/web, no PR file.

## Fix commits (6380900..8f643c6, apps/web, 14 files +335 -109)
- 8500dca S1/S2: StatusTimeline: ARRIVED_LAYER = before: layer (absolute inset-0 -z-10 rounded-md bg-highlight); motion-safe:supports-[transition-behavior:allow-discrete]: opacity-0, transition-opacity, delay hold, duration highlight, ease-in-out, starting:before:opacity-100. Row `isolate`. useFadeAfterMount and ARRIVED_FADE gone; afterUpdate/ArrivedState no longer exported.
- 80ad8b5 S3: CheckoutPage error() -> Field error; phone keeps hint; TextArea takes error (danger, info icon, -error id, aria-invalid Boolean(error)).
- e6bcf6c S4: min-h-svh off OrdersPage:138, OrderPlacedPage:50, SignInFirst:21, CheckoutPage:305/435. OrderPage: LOADING_ORDER='max-lg:min-h-svh' wraps OrderPending when no error, and SignInFirst when session unknown (that state now has no h1; signed out keeps h1).
- a8d883b S5 tests: StatusTimeline.test via OrderUpdates (setState during render), SessionCheck.test, SignInFirst.test (OrdersPage/OrderPage signed-out h1), CheckoutPage tests (stale highlight, errors, default method, radio names, checkout signed-out h2), SignInPage one h1.
- 8f643c6 N7: vi note "Thanh toán mô phỏng: …".

## Hygiene
- No comments added (whole PR diff). Motion classes all motion-safe:. theme.css, e2e, eslint configs, menu/builder/cart/demo, shared/ui except StatusTimeline: unchanged.
- No private detail in the 5 commits' messages+diffs, body, comment c3.
- Body 30 lines, headings Why/What changed/Tradeoffs/Blast Radius/Verification. Figures: 1,390 (+1,112 -278) OK, 569 test lines OK, 22 files OK. Removed test lines: still 6 imports.
- CI on 8f643c6: every job success (review-verdict entries are author's thread review).
- CodeRabbit: summary covers 8f643c6, "No actionable comments were generated in the recent review"; thread reply accepted the author's answer (e2e unchanged in 13d).

## Browser floor
docs/design/market-table/README.md:263: Chrome/Edge 105, Safari 16, Firefox 121. @starting-style: Chrome 117, Safari 17.5, Firefox 129; transition-behavior: Chrome 117, Safari 17.4, Firefox 129. Between floor and support: layer static (stays until next update), as body says. Safari 17.4 alone: @supports true but no @starting-style -> layer starts at opacity 0 -> no highlight at all (narrow).
