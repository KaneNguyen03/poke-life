# Independent QA review of #89 at 31249ec

Paths of the review host are redacted: `<scratch>` is the scratch folder, `<api-port>`, `<web-port>`
and `<db-port>` this clone's ports. Every command ran with no `ANTHROPIC_*` variable (`scripts/noai`).
Each heavy step waited for a 1-minute load of 6 or less (`scripts/step.sh`); the first line of
each log gives the load at its start.

| Check | Log |
| --- | --- |
| `npm ci`, lint, typecheck, `npm test`, build, lint after build | `logs/01-npm-ci.log` to `logs/06-lint-after-build.log` |
| The whole e2e suite (`npm run test:e2e`) | `logs/07-e2e-suite.log` |
| `plan-scope --pr 89`, and with a `test(web)` title | `logs/10-plan-scope.log` |
| `pr-title` on the title and on the commit subject | `logs/11-pr-title.log` |
| Scope, comments, `.env`, gitleaks | `logs/12-scope-hygiene.log` |
| Guards self-test, `no-exists-only-tests` | `logs/13-guards-selftest.log`, `logs/14-no-exists-only.log` |
| Order of events on the head's panel (`scripts/zz-review-order.spec.ts`) | `logs/20-order-events.txt`, `logs/20-order-probe.log` |
| The same under S1's wrong panel | `logs/21-survivor-order-events.txt`, `logs/21-survivor-*.log` |
| Wrong panels, gate probes, M6, M13, X2 on `main`'s test file (`scripts/mutate.sh`) | `mut/<name>.patch`; `logs/m-<name>-summary.log`, `-unit.log`, `-e2e.log`, `-build.log` |
| 20 runs of `e2e/ai-suggest.spec.ts`, 11-20 with two busy loops (`scripts/repeat.sh`) | `logs/30-repeat-summary.txt`, `logs/30-repeat/run-<n>.log` |
| The PR body as reviewed | `pr89-body.md` |

The CI job logs of the head are kept by `archive-review.sh`, not here.
