# Review 6408030507 on #66

- Reviewed commit: `8f643c622e340cd89ba7487e8719a78fd55a3cd9`
- Submitted: 2026-12-18T09:35:24Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6408030507

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 8f643c622e340cd89ba7487e8719a78fd55a3cd9, run in a scratch clone merged with `main` 8acedf3 (a no-op: the head already contains `main`).

**Verdict: pass.** Round one's S1 to S5 and N7 are fixed, each measured again at this head and each new rule pinned by a test that turns red under its wrong change; the merge brings only `main`'s files, every check passes, and what is left is five Notes.

Logs (redacted; images kept as records): [qa-logs `pr/66/8f643c6/review-20261218T093332Z`](https://github.com/KaneNguyen03/poke-life/tree/d0bfff0319041a10532704d22704353ba1665c29/pr/66/8f643c6/review-20261218T093332Z). The head did not move while I worked. Round one: [review of `6380900`](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512).

## What I ran

Clean clone from `scripts/qa/scratch.sh new 8f643c6…`, its own database; `uptime` before each heavy step, each started at a 1-minute load of 6 or less, except the install (6.3), the first database reset (6.9) and the integration run (7.3), which all passed.

| Check | Command | Result |
| --- | --- | --- |
| The merge | `diff <(git diff d6306b1^1 d6306b1) <(git diff fbb50ed 8acedf3)` | identical: `d6306b1` brings exactly `main`'s 21 files (`evals/`, `scripts/`, `docs/quality/README.md`), none of this PR's |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: 785 (contracts 11, domain 191, api 116, web 467) |
| Build, lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0: 27 files, 268 tests |
| E2E | `npm run test:e2e` | exit 0: 14 passed; `git diff origin/main...HEAD -- e2e` empty |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 |
| Scope, title | `plan-scope.mjs --pr 66`, `pr-title.mjs --title "<title>"` | plan PR 13d, 22 changed, 0 outside; title ok |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD --redact` | 7 commits, no leaks; the five new commits, the body and the verification comment grepped for addresses, ports, paths and tokens: none |
| Comments, classes, untouched paths | grep of `git diff origin/main...HEAD` | no added comment; every new motion class is `motion-safe:supports-[transition-behavior:allow-discrete]:before:…`, no bare `transition-*`, `theme.css` and `shared/ui` other than `StatusTimeline*`, `e2e/`, the ESLint configs and the menu, builder, cart and demo folders unchanged |
| Existing tests | `git diff origin/main...HEAD -- '*.test.ts*' \| grep '^-[^-]'` | still the 6 import lines of round one |
| CI | check runs on `8f643c6` | success for every job by name: api, audit, build, CodeRabbit, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit (review-verdict: the author's thread reply) |
| Body | `gh pr view 66 --json body` | 30 lines, the fixed headings in order; 1,390 = +1,112 −278, 569 test lines and 22 files match the diff; 785 / 467, 268, 14, 90/90 match my runs |

**Live scenario** (plan 13d), from `npm run db:reset`, then `npm run dev`, one context and one demo session: the 13c bowl `924 kcal 186,000 ₫`; checkout `410,000 ₫`, Cash on delivery checked; order page `410,000 ₫`, delivery `15,000 ₫`, `Placed`, nothing highlighted on first load; admin moves it to Preparing (`200`), shown 400 ms after the call, "Cancel order" gone; the layer `rgb(255, 241, 201)` at opacity 1 to 0.997 s, 0.93 at 1.5 s, 0.50 at 2.0 s, 0.07 at 2.5 s, 0 at 3.0 s (`::before` transition `opacity | 1s | 2s`; the row's own `all 0s`, background transparent); reduced motion: opacity 1 at 0, 1, 2, 3.2, 5, 10 and 20 s, and on the next update only the new row has a layer; second order by card `payable`, `174,000 ₫`, declined with "The card was declined, and the order is cancelled." and "Try again"; one solid action per state as in round one. 140 captures (8 pages × 390/1440 × light/dark × en/vi, plus the highlight, the declined pay page, `/admin/login` and the signed-out states). Pass.

## Round one's findings, measured again my way

**S1, fixed.** The arrived row's highlight is now a `before:` layer (`apps/web/src/shared/ui/StatusTimeline.tsx:41-42`, `ARRIVED_LAYER`) whose opacity alone fades; the row transitions nothing of its own. Four runs (`probe-scheme/`), light → dark and dark → light, during the hold (switched 0.2 s after the event) and after the fade (4 s): 0.05 s after the switch the status word, the "by" text, the time and the layer are all in the new scheme, in every run. On the full layer the word reads 14.26 (light) and 9.55 (dark), "by" 5.84 and 5.60; after the fade 16.04 / 6.57 and 14.27 / 8.37. The hold and fade keep their schedule across the switch. My dark Vietnamese after-update capture, taken the plan's way, now shows "Đang chuẩn bị bởi nhà hàng".

**S2, fixed.** Preparing, then Out for delivery 0.4 s and 0.8 s later (`repro-two-updates/`): 0.05 s after the second event the Preparing row has no layer at all (`content: none`) and a transparent background; Out for delivery's layer is 1 to about 1.2 s, 0.73–0.75 at 1.8 s, 0.10 at 2.4 s, 0 at 3.0 s, its own hold and fade.

**The layer and the rules.** Every new class is `motion-safe:supports-[transition-behavior:allow-discrete]:…` on `before:`, the times come from `--duration-highlight-hold` and `--duration-highlight`, and `theme.css` is unchanged. Under reduced motion the layer stays at opacity 1 (20 s measured) until the next update. A screen reader hears nothing of it: the layer's `content` is `""`, the accessibility tree during the highlight equals the one after it, and nothing changes inside a live region (`sr/`).

**S3, fixed.** Phone `12`, an address of 301 characters and a note of 501 (`s3-head/`, `captures/head-checkout-errors-*`): each field has `aria-invalid="true"`, a 2 px `danger` border and its message as `Field`'s error, `#b3261e` (light) / `#ff978c` (dark) at 14 px with the 20 px info icon, tied by `aria-describedby`; the phone keeps its fixed hint (muted, 13 px) beside the error, before and after the submit. Focus stays on the submit button, as on `main` (`s3-main/`: the same messages muted at 13 px, focus on the button).

**S4, fixed, with the exception measured.** Signed in, fresh load, 2 s after network idle, median of 3, the same fixed delays on both (session refresh +300 ms, order reads +500 ms), `main` on its own web sources in the same clone:

| Page | `main` dev | head dev | `main` production | head production |
| --- | --- | --- | --- | --- |
| `/orders` 390 / 1440 | 0.0893 / 0.0025 | 0.0893 / 0.0025 | 0.0893 / 0.0025 | 0.0893 / 0.0025 |
| `/orders/:id` 390 / 1440 | 0.0935 (header row 0.0892 + footer 0.0041) / 0.0025 | 0.0980 (header row 0.0979) / 0.0025 | 0.0934 / 0.0025 | 0.0980 / 0.0025 |

`/orders` is back to `main`'s figures and the footer no longer moves anywhere. The order page's exception (`apps/web/src/features/orders/OrderPage.tsx:213`, `max-lg:min-h-svh`) reaches only its session check and its order loading below 1024 px (844 px at 390; 25 px at 1440); signed out, not found and the shown order have none (`exception/`). It does not bring `/orders/:id` to `main`'s figure: 0.0045 over it at 390, all on the header row's shift (0.0892 → 0.0979), which the reserved screen makes larger. In my clone only, without the reserve the page measures 0.1312 (footer 0.0419), the author's figure, and with the reserve as an empty spacer after the line instead of a wrapper 0.0981 (`cls-variant-*/`); so within 13d's paths the reserve is the smallest of what was measured, and a way with no height would need the footer, which is the shell's (`Shell.tsx`). The body names the exception and its 0.1312, but not its file; the verification comment does.

**S5, fixed.** Each rule round one listed now has a test, and each new test turns red under a wrong change of mine and passes on the head (web suite 467 passed; 31 single changes, each restored, `mutants/`):

| New test | Red under |
| --- | --- |
| `StatusTimeline.test.tsx`: first render marks nothing | M1 (the hook starts from `[]`), S2m |
| marks the arrived event, moves the mark | M2 (no `bg-highlight` on the layer), M35 (no ring), S2m |
| the highlight on the arrived row only | S2m (the Preparing row keeps the layer after the mark leaves) |
| the fade switched on, hold and fade from the tokens | M3 (no `opacity-0`: never fades), M3b (no starting style), M5 (no hold), M5b (no fade duration), M2, M4 |
| the row's own colours never transition | S1m (`motion-safe:transition-colors` back on the row) |
| the highlight stays under reduced motion | M4 (`opacity-0` without `motion-safe:`) |
| the newest of two events in one update | M7 (`findLast` → `find`) |
| Cancelled with an x on danger | M1, M2 |
| `CheckoutPage.test.tsx`: Cash on delivery checked by default | M10 (`initial="SIMULATED_CARD"`), M27 (the `Choice` default flipped) |
| each radio named exactly, its note as description | M21 (no `aria-labelledby`), M21b (no `aria-describedby`) |
| the `CART_STALE` panel on `highlight` | M25 (back on `danger-soft`) |
| each message as the field's error, the phone's hint kept | S3m (the phone's error as its hint), S3n (text area error muted), S3o (not linked), S3p (address error dropped) |
| checkout signed out: the sign-in form's heading an h2 | M14 (the form keeps its h1) |
| `SignInFirst.test.tsx`: `/orders` and `/orders/:id` signed out, one h1 | M14, M15 (`/orders/:id` loses it), M15b (`/orders` loses it) |
| `SignInPage.test.tsx`: one h1 on each sign-in page | M14b (the standalone form's heading an h2) |
| `SessionCheck.test.tsx`: the line sets its own size | M20 (signed out), M20b (signed in) |

26 of 31 are killed. The five survivors: S2n (N1), X1, X2 and X3 (the S4 reserves: layout no unit test sees, as in round one), N7m (a Vietnamese string). The author's figure, 17 of 17 red, agrees with mine for the mutants we share.

**N7, fixed.** "Thanh toán mô phỏng: không trừ tiền thẻ thật." now matches the label "Thẻ (mô phỏng)".

**What the author did not re-run, run by me at the head:** large text on 13 states (`/checkout` with errors and `/orders/:id` after an update among them), 320–390 px × 100–200 % × en/vi: 520 cells, none scrolls sideways. 44 × 44 and Tab at 390 on the checkout, the checkout with its errors showing, the order page while it can be cancelled and after an update: no control under 44 × 44, every Tab stop `solid 3px` in `focus`, light and dark (the first walk after a submit found no stop in either order of schemes; the second found all 14, so both schemes are covered).

**CodeRabbit** reviewed this head: its summary covers `8f643c6` and says "No actionable comments were generated in the recent review", so there is nothing new to class. On its round-one thread it accepted the author's answer; that finding was right, and it is now pinned (M3, M3b, M5, M5b red).

**Not repeated, and resting on round one at `6380900`:** the money-path probes (request shapes, double click, the 5xx and dropped-connection retries, when the cart empties; this round touches none of checkout's submit code, and the live run's requests have the same shape), `/login` and `/register` per session, the keyboard-only flows, the shadow and contrast measurements other than the timeline's and the errors', the touch and focus walks on pages other than the checkout and the order page, the stale-cart panel live (now pinned by M25's test), the 7-order layout shift, and the per-job breaks.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The layer's `isolate` is load-bearing and untested.** `apps/web/src/shared/ui/StatusTimeline.tsx:52` makes the row a stacking context, so the `-z-10` layer paints above the card. With `isolate` removed (my clone only, `isolate/`), the layer still computes `rgb(255, 241, 201)` at opacity 1, but the painted pixel inside the row is the card's `rgb(255, 255, 255)`: the highlight disappears and all 467 tests pass (S2n). One assertion that the arrived row carries `isolate` would pin it.

**N2. The order page's reserve leaves `/orders/:id` 0.0045 over `main` at 390** (0.0980 against 0.0935 dev, 0.0934 production), all on the header row's shift, which is `Header.tsx`'s; the footer no longer moves. Under 0.1, smaller than every alternative measured (none: 0.1312; a spacer: 0.0981), and named in the body without its file (`OrderPage.tsx:213`, `LOADING_ORDER`).

**N3. `/orders/:id` during the session check has no h1.** `OrderPage.tsx:296-301` now draws "Checking your session…" alone (round one showed "Your orders" there); `main` has none either, and the h1 tests cover the signed-out state only. The same family as round one's N6.

**N4. Browsers between the floor and `@starting-style`.** The floor is Chrome/Edge 105, Safari 16, Firefox 121 (`docs/design/market-table/README.md:263`). Below Chrome 117, Safari 17.5 and Firefox 129 the layer stays until the next update, as the body says. Safari 17.4 alone has `transition-behavior` but not `@starting-style`, so it passes the `@supports` gate and its layer would start at opacity 0: no highlight at all in that one version. Not checked in Safari; narrow.

**N5. Round one's N1 to N6, N8 and N9 stand,** left for later pull requests as the coordinator recorded; N1 (no live region announces an update) measured again, unchanged.

## Not verified

- A hidden tab with the CSS fade: headless Chromium keeps every tab visible, so whether the fade runs unseen behind another tab is not checked (round one's emulation held `requestAnimationFrame`, which this code no longer uses).
- Safari and Firefox: every run is Chromium.
- Spoken screen-reader output: I checked the accessibility tree and live regions.
- The e2e against this round's mutants (none of them renames a hook).
- Each of the 140 captures by eye: I looked at the order page's after-update and highlight states and the checkout's errors, light and dark, en and vi.

## Checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | `plan-scope.mjs --pr 66`: plan PR 13d, 22 changed, 0 outside |
| `tests_added` | pass | every rule of round one's S5 and S1 to S3 has a test, each red under my wrong change (table above) |
| `failing_first` | pass | the author's `red/` and `mutants/` logs on `qa-logs`; 26 of my 31 mutants fail the suite |
| `no_comments` | pass | no added comment in the diff, CSS and JSX included |
| `no_secrets` | pass | gitleaks over `origin/main..HEAD` clean; the new commits, the body, the comment and my saved logs grepped: nothing private |
| `live_scenario` | pass | ran at the head from `npm run db:reset`: every plan condition holds (`live/`) |

```json
{
  "verdict": "pass",
  "commit": "8f643c622e340cd89ba7487e8719a78fd55a3cd9",
  "findings": [
    { "id": "N1", "severity": "note", "title": "the row's isolate keeps the layer visible and no test pins it; removed, the highlight vanishes with every test green", "evidence": [{ "file": "apps/web/src/shared/ui/StatusTimeline.tsx", "line": 52 }] },
    { "id": "N2", "severity": "note", "title": "the order page's reserve leaves /orders/:id 0.0045 over main at 390, on the header row; the body does not name its file", "evidence": [{ "file": "apps/web/src/features/orders/OrderPage.tsx", "line": 213 }] },
    { "id": "N3", "severity": "note", "title": "/orders/:id during the session check has no h1, as on main", "evidence": [{ "file": "apps/web/src/features/orders/OrderPage.tsx", "line": 296 }] },
    { "id": "N4", "severity": "note", "title": "below @starting-style the highlight stays; Safari 17.4 alone would show none", "evidence": [{ "file": "apps/web/src/shared/ui/StatusTimeline.tsx", "line": 41 }] },
    { "id": "N5", "severity": "note", "title": "round one's N1 to N6, N8 and N9 stand, left for later pull requests", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope.mjs --pr 66: plan PR 13d, 22 changed, 0 outside" },
    "tests_added": { "result": "pass", "reason": "every rule of round one's S5 and S1 to S3 has a test, each red under a wrong change of mine" },
    "failing_first": { "result": "pass", "reason": "the author's red and mutants logs on qa-logs; 26 of my 31 mutants fail the suite" },
    "no_comments": { "result": "pass", "reason": "no added comment in the diff, CSS and JSX included" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD clean; new commits, body, comment and saved logs grepped: nothing private" },
    "live_scenario": { "result": "pass", "reason": "ran at the head from npm run db:reset; every plan condition holds" }
  }
}
```

Verdict: pass

