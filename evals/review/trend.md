# Review eval trend

Blocker recall and false Blockers of each review-eval run in `evals/review/<UTC>/` on this
branch, newest first, built by `scripts/qa/eval-trend.mjs` on `main`. The pass/fail trend of
test runs is in Allure, not here.

Current: the review skill, the prompt, the cases and the runner on `main` are the ones the newest run used.

| Started | Folder | Commit | Model | Passed | Blocker recall | False Blockers | Allure | Drop |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `2027-01-02T12:46:27Z` | `20270102T124838Z` | `9a56f76` | `claude-opus-5-5` | 6/10 | 6/10 (60.0 %) | 1 |  |  |
| `2026-12-23T09:25:53Z` | `20261223T072950Z` | `677f855` | `claude-opus-5-5` | 5/10 | 6/10 (60.0 %) | 2 |  |  |
