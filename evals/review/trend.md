# Review eval trend

Blocker recall and false Blockers of each review-eval run in `evals/review/<UTC>/` on this
branch, newest first, built by `scripts/qa/eval-trend.mjs` on `main`. The pass/fail trend of
test runs is in Allure, not here.

**STALE**: the review skill, the cases, the runner changed on `main` since the newest run. Its figures are below; run the review eval again (`evals/review/README.md`).

| Started | Folder | Commit | Model | Passed | Blocker recall | False Blockers | Allure | Drop |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `2026-12-23T09:25:53Z` | `20261223T072950Z` | `677f855` | `claude-opus-5-5` | 5/10 | 6/10 (60.0 %) | 2 |  |  |
