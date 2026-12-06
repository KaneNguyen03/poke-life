# QA re-review of #49 at 84d02a53c299910496dca618abd422b7fed95d97

Clone: `scripts/qa/scratch.sh new 84d02a5…` (merged with `main` `4df0126`; the merge tree equals the head's tree).

| File | What |
| --- | --- |
| `expected-before-reading.md` | what every run must do, written from the coordinator's rules before reading the new code |
| `rv-unit.log`, `qalog-unit.log` | `review-verdict.test.mjs` 51/51, `qa-log.test.mjs` 8/8 |
| `qa-test-run1.log`, `qa-test-run2.log` | `bash scripts/qa/qa.test.sh` twice: 210/210 each |
| `prettier.log`, `doclinks-*.log`, `plan-scope.log`, `gitleaks.log` | all exit 0 |
| `pr-checks.txt`, `ci-qa-scripts-84d02a5.log` | CI on the head, attempt 1 |
| `probe-matrix.log` | the workflow's own `run:` block (stub `gh`; the base holds the validator, the checkout an always-ok copy): 6 starting reviews x 5 head states, 30 runs |
| `probe-edges.log` | shadowing, claimed-review escapes, `commit_id` not 40 hex, hostile body (N2), `constructor`, the base cut-off. One line marked as a probe bug is superseded by the line after it |
| `probe-byhand.log` | the coordinator's two by-hand paths from `docs/quality/README.md:225-232` on fixtures |
| `mutants-unit.log`, `mutants-qa.log` | S2's five survivors again (all killed) and 11 new mutants (R1-R11) |
| `real-reviews-with-record.txt`, `real-review-records/` | the two round-1 records on #47's reviews, still exit 0 |
| `author-comments.md`, `pr-body.md` | what was compared |
| `probe-scripts/` | every script used |
