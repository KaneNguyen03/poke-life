## Comment 7426017342 at 2026-12-04T22:30:29Z

https://github.com/KaneNguyen03/poke-life/pull/47#issuecomment-7426017342

### QA fixes for review 6192778225: head `7f8dae8`

One more commit, `7f8dae8`, for CodeRabbit's finding on `607d065`. Keying the checkout by the viewer there had a cost: a sign-out and sign-in of the same customer remounted the flow, so a key whose outcome was unknown was lost, which is the S1 class again.

- **The fix.** Each customer's attempts now live above the keyed flow (`attemptsFor`) while the checkout page is open. The same customer gets them back, so the key is kept; another customer gets its own.
- **Test.** "the attempts of each customer > keep an unknown key across a sign-out and sign-in of the same customer, and give another customer its own". A mutant that always creates a new store fails it (exit 1).
- **Not changed:** CodeRabbit's second point, an abandoned flow emptying the cart. The cart belongs to the browser and holds the lines just ordered; the reason is in the thread.

Checks on `7f8dae8`:
- **Clean clone:** `npm ci`, lint, typecheck, test (web 195), build, lint again, `db:reset`, `test:int` (245), `test:e2e` (4 passed) and audit (0) all pass ([fix folder](https://github.com/KaneNguyen03/poke-life/tree/b69a93a6b87c55552a7b937ccfb1dc3f80ef6dcd/pr/47/7f8dae8/fix-20261204T222338Z)).
- **Live on the built apps** ([live folder](https://github.com/KaneNguyen03/poke-life/tree/215c5743b28de6b82b168c927c3107dc6d75812c/pr/47/7f8dae8/live-20261204T222338Z), `06-compare.md`):
  - the plan's scenario passes: card PLACED/SUCCEEDED and cash PLACED/PENDING, both 525 and 115000;
  - I3 (502 HTML page) gives one order under one key;
  - I3b (500 problem) gives one order under one key.
- **CI:** [run 47437568722](https://github.com/KaneNguyen03/poke-life/actions/runs/47437568722), every required check green, `e2e` included (54 s).


