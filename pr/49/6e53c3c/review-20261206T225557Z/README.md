# QA re-review of #49 at 6e53c3c5fd17329296298704ccdb0169ad1ab695

Clone: `scripts/qa/scratch.sh new 6e53c3c…` (merged with `main` `4df0126`; the merge tree equals the head's tree, `ae0d101`).

| File | What |
| --- | --- |
| `diff-84d02a5-6e53c3c.patch` | the whole change since my last review: three files |
| `rv-unit.log`, `qalog-unit.log`, `qa-test-run1.log` | 54/54, 8/8, 210/210 |
| `prettier.log`, `doclinks-*.log`, `plan-scope.log`, `gitleaks.log` | all exit 0 |
| `pr-checks.txt`, `ci-qa-scripts-6e53c3c.log`, `pr-body.md` | CI on the head (attempt 1, `e2e` included) and the body (33 lines, 54 cases) |
| `probe-byhand.log` | the coordinator's by-hand path as the docs now give it (`--pr --head`), on fixtures |
| `probe-bidi.log` | bidi and other format characters, and the hostile body, through the workflow's `run:` block |
| `mutants-unit.log` | R4 and R5 again, and five mutants of the `CONTROL` line (Q1-Q5) |
| `after-merge-commands.log` | the author's after-merge commands (comment 7466104134) run against #49 before the merge |
| `author-comment.md` | that comment |
| `probe-scripts/` | the scripts |
