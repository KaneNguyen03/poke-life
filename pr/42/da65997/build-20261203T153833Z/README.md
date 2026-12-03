# PR 42 (plan PR 10) author evidence after merging origin/main f05dde9, head da65997

The coordinator asked for this merge after #41 (optional Allure reporter) merged.

- `01-merge.txt`: the merge result and `git diff origin/main -- package-lock.json`. The merge was clean, including the lockfile. `npm install` left `package-lock.json` unchanged, so npm did not regenerate it and nobody edited it by hand. The diff against main holds only this PR's web dependencies (`@poke-life/domain`, `zustand` 5.1.0).
- `02-plan-scope.txt`: the plan-scope check with the PR title and body on da65997.
- `clean-clone/`: `verify-clone.sh` on a `scripts/qa/scratch.sh` clone of da65997: npm ci, lint, typecheck, test (web 89), build, lint after build, `npm audit --audit-level=high`, db:reset, `test:int` (206). All exit 0. A fixture value from `http-foundation.test.ts` is redacted in `04-test.txt`.
- The breaks evidence is unchanged from [build e04913e](https://github.com/KaneNguyen03/poke-life/tree/6b8902f87fac4bb9bafeebf8664debf867b18f0b/pr/42/e04913e/build-20261203T135834Z). Since e04913e, `apps/web/src` has changed only by the header cart link's `aria-live` (c9318e4). The merge's only change under `apps/web` is #41's reporter lines in `vite.config.ts`.
