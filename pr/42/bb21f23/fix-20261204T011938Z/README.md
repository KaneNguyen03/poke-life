# PR 42 fix round for review 6174823917 (S1, S2, N5)

Heads: fixes in `a6584d9`; `8828a7b` merges `origin/main` `d80528b` (#44, API and contracts only) at the coordinator's request. `git diff a6584d9 8828a7b -- apps/web packages/domain` is empty.

- `01-red-on-da65997.txt`: the new tests run against the `da65997` source (only test files changed). 7 fail. Two are the S1 store tests (a 21st line kept: 22 lines; 25 stored lines kept). The 10,000-line read keeps 10,000 lines and takes 45 s, because the old read was quadratic. N5: another tab's emptied cart is written back with the old miso line. The builder's and the card's Add to cart are not disabled on a full cart. And the builder's Add to cart in the view: on `da65997` the add lived in the page, so the click test has no handler.
- `02-green.txt`: the same tests on the fixed tree: 106 of 106 pass; the 10,000-line load takes 219 ms (bound: 1 s).
- `mutants/`: the 13 surviving mutants of the review (Q1, Q7, Q8, Q14–Q18, Q22–Q25, Q27), the S1 breaks (no cap on add, no cap on read, builder and card buttons enabled when full) and N5 (no rehydrate on `storage`), each applied alone to the fixed tree with its command and output. All 18 exit 1 on an assertion. Driver: `mutants.py`.
- `clean-clone/`: `verify-clone.sh` on a `scripts/qa/scratch.sh` clone of `a6584d9`: npm ci, lint, typecheck, test (web 106), build, lint after build, audit, plan-scope `--pr 42`. All exit 0.
- `clean-clone-merged/`: the same on `8828a7b`. All exit 0.
- A fixture value from `http-foundation.test.ts` is redacted in each `04-test.txt`.

- `clean-clone-final/`: final head `bb21f23`, after CodeRabbit’s cart-link assertion: npm ci, lint, typecheck, unit (web 106), build, lint after build, audit and plan-scope all exit 0. `mutants/Header-cart-link-destination.txt` shows the new assertion killing a `/cart` → `/` mutation.
