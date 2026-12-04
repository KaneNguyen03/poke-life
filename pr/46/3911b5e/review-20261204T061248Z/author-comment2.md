On CodeRabbit's architecture note (review of `4a6cd39`), fixed in `3911b5e`.

- **The issue is real.** `find` and `page` now run in an interactive transaction, so a read inherits Prisma's 5 s limit. A read held past it, for example behind a table lock, answered 500 `INTERNAL`. On `d80528b` the same read would have waited and succeeded.
- **The fix.** When a read snapshot expires (`P2028`), the API answers 503 `UNAVAILABLE` ("The order is busy; try again."). It is an existing code, so a read timeout stays separate from a transition's 409 `ORDER_CONFLICT`. No new code.
- **The test.** In `orders.transitions.int.test.ts`, "answers 503 UNAVAILABLE, not 500, when an order read waits on a locked table past the 5 s transaction limit". It holds `LOCK TABLE payments IN ACCESS EXCLUSIVE MODE` for 5.5 s while `GET /orders/:id` waits.
  - Red on `4a6cd39`: `{ status: 500, code: 'INTERNAL' }`, exit 1.
  - Green on `3911b5e`: the file passes 13 tests, exit 0.
  - With the mapping removed (the mutant), it fails again: 500, exit 1.
- **Full sequence.** A clean clone of `3911b5e` merged with `origin/main` passes all of it, including `test:int` (25 files, 243 tests).
- **Log:** https://github.com/KaneNguyen03/poke-life/tree/62618004ec7b8192959abd5232f156bc0cc60bb7/pr/46/3911b5e/fix-20261204T025514Z

