# Review 6166941273 on #40

- Reviewed commit: `f61eed7fa0b183e675773b183cb5b31ac596fe43`
- Submitted: 2026-12-03T09:28:02Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/40#pullrequestreview-6166941273

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `f61eed7fa0b183e675773b183cb5b31ac596fe43`, on `main` `565f130`, behind by 0. The head did not move during the review.

## Summary

All three changes do what they claim:
- `runsTests` now counts `playwright test`, and every existing case classifies exactly as on `main`.
- The own-copy fallback step is gone, the M1 guard still runs only from the base copy, and deleting or weakening its step still turns `v1-checks` red.
- The new test pins db-scope's documentation boundary.

I found no Blocker and no Should-fix; the rest are Notes. CI at `f61eed7`: every check green (run 47074008892 and the PR checks).

## Reproduced (scratch clone of `f61eed7`)

```
guards.test 75/75 · v1-checks 8/8 · defect-register.test 17/17 · run.test 27/27
node scripts/guards/defect-register.mjs -> 31 entries (11 done, 3 gone-by-design, 1 cut, 0 needs-decision, 16 pending), 0 problems
```

## 1. `runsTests` (`scripts/guards/defect-register.mjs:16-19`)

**Existing cases.** All 19 classify exactly as on `main` (I diffed both trees' outputs):
- **test-based:** C1, D5 ×2, M3 ×2, S2, S4 ×2, S5;
- **not test-based:** C5, C6, D3, D7, M5, M6, S8 ×2, `v1-m1-should-be-defined-test` and `v1-m1-ci-step-removed`.

**Other forms:**

| Command | `runsTests` |
| --- | --- |
| `npx playwright test --project=chromium` | true |
| `npm run test:e2e -- --grep "\[v1:C2\]"` | true |
| `pnpm exec playwright test` | true |
| `cd e2e && npx playwright test`, `npx playwright test e2e/ordering.spec.ts -g x` | true |
| `npm run test-e2e` | true |
| `npx playwright install --with-deps`, `npx playwright show-report`, `npx playwright codegen` | false |
| `node scripts/guards/v1-checks.mjs` | false |
| `npx playwright test-server` | **true** (see Notes) |
| `npm run e2e`, `node --test …`, `pnpm test`, `npm t`, `yarn test` | **false** (see Notes) |

## 2. The fallback removal

`.github/workflows/pr-guards.yml` now has only `node /tmp/guards/scripts/guards/no-exists-only-tests.mjs` (line 50) for M1. No step copies a PR's own guard into `/tmp/guards`. The other guard steps already run from `/tmp/guards`, and only the self-test step `node scripts/guards/guards.test.mjs` runs the PR's copy, by design.

Each line below is one edit to the workflow in the scratch clone, followed by `node scripts/guards/v1-checks.mjs`:

| Edit | `v1-checks` |
| --- | --- |
| step deleted | `[v1:M1] FAIL: no step in guards-selftest runs exactly …` |
| `continue-on-error: true` | `FAIL: guards-selftest continues on error` |
| `if: false` | `FAIL: guards-selftest has an if:` |
| path changed to the PR's `scripts/guards/no-exists-only-tests.mjs` | `FAIL: no step … runs exactly` |
| a new step `cp scripts/guards/no-exists-only-tests.mjs /tmp/guards/scripts/guards/` before it | **ok** (see Notes) |

Main's runner as CI runs it (`--base 565f130 --only v1-m1-ci-step-removed,v1-m1-should-be-defined-test`) catches both:
```
CAUGHT   v1-m1-ci-step-removed (defect-register, exit 1) (applied by its lines, 3 context lines; node evals/planted/run.mjs --regenerate v1-m1-ci-step-removed refreshes it)
CAUGHT   v1-m1-should-be-defined-test (guards-selftest, exit 1) [v1:M1] FAIL apps/api/src/health/health.module.test.ts: …
```

## 3. The documentation boundary

The new test pins `DOCUMENTATION` in `evals/planted/db-scope.mjs:14`, which is `path.endsWith('.md') || path.startsWith('docs/')`. Its fixtures match that definition:
- `README.md`, `apps/web/README.md`, `docs/v2-plan.md` and `docs/process/plan-scope.json` count as documentation;
- `apps/api/docs/x.ts`, `packages/domain/src/docs/index.ts`, `apps/web/x.md.bak`, `apps/web/notes.mdx` and `scripts/docs-check.mjs` do not.

The redefinition gate defines it differently: `REDEFINABLE` (`evals/planted/lib.mjs:32`) is `path.startsWith('evals/planted/') || path.endsWith('.md')`, so it does **not** count non-Markdown files under `docs/` (for example `docs/process/plan-scope.json` or `docs/quality/v1-defects.json`).

That is the safe direction: the gate that lets a case be redefined is the narrower one. The wider db-scope boundary only skips the db tier on PRs that change nothing outside Markdown, `docs/` and `evals/planted/`. No db-tier check reads a file under `docs/` today. See the Notes.

## 4. My mutants (15)

13 are caught:
- **`runsTests`:** playwright not a runner; any playwright command counted; playwright plus any word counted; `vitest` dropped; `npm test` dropped; `npm run test:*` dropped.
- **`DOCUMENTATION`:** `.md` anywhere in a path; `docs/` anywhere; Markdown only at the root; `docs/` dropped; Markdown dropped; `.mdx` counted; any `.json` counted.

Two survive:
- `runsTests` counting **any** `npm run <script>` (for example `npm run lint`);
- `DOCUMENTATION` using `startsWith('docs')` without the slash, which would count a root `docs-check.mjs`. The fixture is `scripts/docs-check.mjs`, which does not start with `docs`.

## 5. Comments

None added in any of the four changed files.

## Notes

- **`runsTests` edge cases.**
  - `npx playwright test-server` counts as a test run, because `\b` matches at the hyphen. A case built on it would only be asked for a tag, so the error is on the safe side.
  - `npm run e2e`, `node --test`, `pnpm test`, `npm t` and `yarn test` do not count. If plan PR 11 names its script `e2e` rather than `test:e2e`, its cases would escape the tag rule again. Use `test:e2e`, or widen the pattern in that PR.
- **The `v1-m1-ci-step-removed` patch is stale.** Removing the fallback step moved its context lines: it now applies "by its lines, 3 context lines" and still CAUGHT. It cannot be regenerated in this PR, because `pr-guards.yml` is not under `evals/planted/` or Markdown. A follow-up limited to `evals/planted/` can run `--regenerate v1-m1-ci-step-removed` before the context drifts further.
- **A `cp` step can still be added.** A new workflow step that copies the PR's guard over `/tmp/guards/…` still passes `v1-checks`. Every guard in `pr-guards.yml` has this exposure, and the workflow header says so. Removing the standing fallback means it now takes a visible new step, labelled `harness`, rather than a one-word edit.
- **Two definitions of "documentation."** db-scope's (Markdown and `docs/`) and the redefinition gate's (Markdown and `evals/planted/`) differ on non-Markdown files under `docs/`. If a db-tier check ever reads a file under `docs/`, db-scope would skip that check on a docs-only PR. Narrow `DOCUMENTATION` to Markdown then, or name the file.
- **Surviving mutants.** The two above. A fixture of a root-level `docs-check.mjs` and a negative `npm run lint` assertion would kill them.

## What I could not verify

- I did not run a real Playwright case, because none exists yet.
- I did not re-run the full CI. It is green at `f61eed7`.

Verdict: pass

