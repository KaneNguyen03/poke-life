# QA review of #49 at d22471c7594284c4ced60174d0bb6168f6541db1

Reviewed commit: `d22471c` (GitHub's merge of `main` `4df0126` into `8dc55ec`). The ten paths of #49 are unchanged
between `8dc55ec` and `d22471c` (`git diff 8dc55ec d22471c -- <ten paths>` is empty). The run began on
`8dc55ec`; those logs are in `head-8dc55ec/`, and every check was repeated on `d22471c` (top level).

| File | What |
| --- | --- |
| `rv-unit.log`, `qalog-unit.log` | `node scripts/qa/review-verdict.test.mjs` 40/40, `node scripts/qa/qa-log.test.mjs` 8/8 |
| `qa-test-run1..3.log` | `bash scripts/qa/qa.test.sh` three times: 192/192 each (and 3 more on `8dc55ec`) |
| `prettier.log`, `doclinks-*.log`, `plan-scope.log`, `gitleaks.log` | the other checks of the brief, all exit 0 |
| `pr-checks.txt`, `ci-qa-scripts-d22471c.log` | CI on the head; `head-8dc55ec/ci-qa-scripts-attempt1.log` is the Allure flake on `8dc55ec` |
| `head-8dc55ec/contract-derived.md` | the contract table, written from the brief before reading `review-verdict.mjs` |
| `probe-workflow.log` | the workflow's own `run:` block (extracted as `qa.test.sh` does) against a stub `gh` in a scratch repository whose base holds the validator and whose checkout holds an always-ok copy; 16 scenarios, including the hostile bodies |
| `mutants.log` | 20 single changes to `review-verdict.mjs`, each against the unit tests: 17 killed, 3 survived (M5, M6, M15) |
| `wf-mutants.log` | 7 single changes to the workflow and `test-logs.yml`, each against `qa.test.sh`: 2 killed (WM1, WM3), 5 survived |
| `real-reviews-*.txt`, `real-review-records/` | the validator on every QA review of #45, #47, #48 (GET only), and two of them with a record written from their Markdown (exit 0) |
| `honest-cases.txt` | records an honest reviewer could write: what is accepted and what is refused |
| `severity-prototype.txt` | a severity named after an `Object` prototype key |
| `probe-scripts/` | every script used above |
