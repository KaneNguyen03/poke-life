# PR 42 (plan PR 10) author evidence, head e04913e

- `01-unit-web.txt`: `npm test -w @poke-life/web -- --reporter=verbose` on e04913e, 89 tests pass.
- `02-plan-scope-local.txt`, `03-plan-scope-pr42.txt`: the plan-scope check with the PR title and body, before opening and on the PR.
- `breaks/`: run at a45760f, whose `apps/web` and `packages/domain` equal e04913e (`git diff a45760f e04913e -- apps/web packages/domain` is empty). Each deliberate break, its diff, its test command and the non-zero exit. Driver: `breaks.py` (applies one change, runs the named test, restores the file). All 13 exit 1 on the intended assertion.
- `clean-clone/`: `verify-clone.sh` on a `scripts/qa/scratch.sh` clone of e04913e merged with origin/main 5098fcf: npm ci, lint, typecheck, test, build, lint after build, `npm audit --audit-level=high`, db:reset, `test:int` (206 tests). All exit 0. A fixture value from `http-foundation.test.ts` is redacted in `04-test.txt`.

| Break | Test that fails |
|---|---|
| b01 Add to cart enabled on violations | removing the base shows "Pick 1 base" |
| b02 hand-summed total shown while the quote fails | removing the base shows "Pick 1 base" |
| b03 priceVnd stored on a bowl line | holds no prices |
| b04 adding salmon again pushes a second entry | adding salmon twice |
| b05 + past maxPortions | + on rice stops at 2 |
| b06 bowlKcal for a cart line | stored line whose ingredient is missing |
| b07 setItem without try/catch | every storage call throws |
| b08 getItem without try/catch | every storage call throws (hasHydrated) |
| b09 ingredients gated on isSuccess | keeps the loaded ingredients when a background refetch fails |
| b10 nameEn shown in vi | shows the Vietnamese price and each nameVi |
| b11 price stored on a product line | adds a side as a product line |
| b12 Add to cart on an unavailable card | unavailable ... with no Add to cart |
| b13 cart error while a query keeps its data | waits for the other query |
