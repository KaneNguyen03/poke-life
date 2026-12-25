Confirmation review of #103 at 5deb2376faa2a01de08530adfe17b1cff2a26503 (one commit on 23b38265, README only).
Paths are masked: <scratch> is the review's scratch folder.

readme-round3.diff              git diff 23b38265 5deb2376
checks/item1-diff.txt           the stat and the empty diff of evals/planted/cases
checks/item2-titles.txt         the 42 titles of infra/test/deploy.test.mjs, each as its own pattern; the seven case.json
checks/item2-pattern-runs.txt   five runs: :408 short and anchored, :294 as it is, anchored, and with \*
checks/light-checks.txt         plan-scope, pr-title, doc-links, gitleaks, the comment grep
checks/pr-checks.txt            gh pr checks 103
ci/item3-planted-runs.txt       every planted-defects run on this branch: summary line, the seven's seconds
scripts/                        the two scripts that made the above
