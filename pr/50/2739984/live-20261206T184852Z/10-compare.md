# PR 12 live scenario at 2739984

Built apps (`node dist/main.js`, `vite preview`), after `npm run db:reset` (02-reset.txt). The
script is driven by the locale files, so the same steps ran in en and vi (06, 07).

| Pass condition | Expected | en (06-scenario-en.txt) | vi (07-scenario-vi.txt) | Result |
|---|---|---|---|---|
| First order's timeline ends in "Cancelled" | Cancelled | ["Placed","Cancelled"] | ["Đã đặt","Đã hủy"] | pass |
| History shows 1 cancelled and 1 placed | 1 + 1 | ["Placed","Cancelled"] (newest first) | ["Đã đặt","Đã hủy"] | pass |
| Second sandbox (new browser context) at the first order's URL | "not found" | "We cannot find this order.", 0 order fields, API 404 NOT_FOUND | "Không tìm thấy đơn hàng này.", 0 order fields, API 404 NOT_FOUND | pass |
| Customer's orders through the API, before and after | 0, then 2 | 0, then 2: second PLACED, first CANCELLED, both 525 kcal and 115000 | same | pass |

Screenshots, each with a `.txt` of the page's main text and URL:

- `*-cancel-asked.png`: Cancel asks once ("Cancel this order?", "Yes, cancel it", "Keep it").
- `*-cancelled-order.png`: the cancelled order with its timeline (Placed, then Cancelled by you), lines, totals, payment status "Not charged", contact and address.
- `*-history.png`: two orders, newest first: #2 Placed "Not paid yet", #1 Cancelled "Not charged".
- `*-second-sandbox-not-found.png`: the second sandbox at the first order's URL, "not found" and nothing of the order.

`breaks/`: each break the brief names, applied in a scratch clone of 2739984, with its diff, command,
exit code and output. Every break exits 1. B6w, B7w and B8 run e2e on that clone's built apps.

`clean-clone/`: the full local sequence on a fresh clone of 2739984 merged with origin/main
4df0126: npm ci, lint, typecheck, unit, build, lint, db:reset, test:int, test:e2e. Every step exits 0.

`05-scenario-en-attempt1-script-bug` is not kept: the first attempt at 2f35e74 stopped on an
ambiguous locator in my script (not the app). The scenario was rerun from `db:reset` with a
restarted API, then rerun again here at 2739984 after one visual fix (no empty Cancel wrapper).
