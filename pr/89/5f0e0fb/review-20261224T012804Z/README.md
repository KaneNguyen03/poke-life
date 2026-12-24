# Independent QA review (confirmation) of #89 at 5f0e0fb

Paths of the review host are redacted: `<scratch>` is the scratch folder, and `<api-port>`,
`<web-port>` and `<db-port>` are this clone's ports. Every command ran with no `ANTHROPIC_*`
variable (`scripts/noai`). Each heavy step waited for a 1-minute load of 6 or less
(`scripts/step.sh`), and the first line of each log gives the load at its start.

| Check | Log |
| --- | --- |
| `npm ci`, lint, typecheck, `npm test`, build, lint after the build | `logs/01-npm-ci.log` to `logs/06-lint-after-build.log` |
| The merge commit: parents, signature, its changes against each parent | `logs/07-merge-commit.log` |
| `gh pr checks 89` on the head | `logs/08-pr-checks.txt`, `ci/head-jobs.txt` |
| The whole e2e suite (`npm run test:e2e`) | `logs/09-e2e-suite.log` |
| Guards, scope, comments, `.env`, gitleaks | `logs/10-guards-hygiene.log` |
| Wrong panels, M6, M13 (`scripts/mutate.sh`, `mut/<name>.patch`) | `logs/m-<name>-summary.log`, `-e2e.log`, `-build.log` |
| Frame sampler and document observer (`probe/zz-review-frames.spec.ts`) on `main`'s panel and under the one-task flash | `logs/20-frames-*.txt`, `logs/20-frames-*-e2e.log` |
| The one-task flash is in its bundle (control build) | `logs/24-control-build.log` |
| Click to admin tab, five tries quiet and five with two busy loops (`probe/zz-review-admin-tab.spec.ts`) | `logs/23-admin-tab.txt`, `logs/23-admin-tab-*.log` |
| 20 runs of `e2e/ai-suggest.spec.ts`, runs 11-20 with two busy loops (`scripts/repeat.sh`) | `logs/30-repeat-summary.txt`, `logs/30-repeat/run-<n>.log` |
| CI on `main`: every run of `ci.yml`, and each `e2e` job's result | `ci/main-ci-runs.txt`, `ci/main-e2e-history.txt` |
| The PR body as reviewed | `logs/pr89-body.md` |

The CI job logs of the head are kept by `archive-review.sh`, not here.
