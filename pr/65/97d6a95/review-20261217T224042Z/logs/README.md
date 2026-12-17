# QA re-review logs: PR 65 at 97d6a959e9e904633aa6151e530fff860c05146a

Machine paths are replaced: `<scratch>` is the review's scratch folder, `<clone>` the scratch clone of the head
(it holds `main` fbb50ed), `<main-clone>` a clone of `main` fbb50ed whose scripts judged as CI's base copy,
`<planted-worktree>` the runner's own worktree. No comment of another account is copied here; `14-ci-checks.txt`
has CodeRabbit's check line with any `scope=` value redacted.

| File | What |
| --- | --- |
| `01-merge-commit.txt` | 97d6a95's tree against a clean merge of its parents; the files it changes; overlap with the PR's files |
| `02-uptime.txt`, `03-npm-ci.log` | load at the start; install |
| `04`..`11` | guards self-test, runner self-test, doc links, module table, title, scope, harness list (`main`'s copies where CI uses them) |
| `12-gitleaks-new-commits.log` | gitleaks over 4249272..8140723 with `main`'s config |
| `13-planted-pr.log`, `13-planted-pr/` | the `pr` tier, `main`'s runner judging the merged head |
| `14-ci-checks.txt`, `15-ci-planted-times.tsv`, `16-ci-planted-p6x-lines.txt` | CI's checks, `planted-defects` times, the p62/p65 lines from CI's logs |
| `17-matcher-diff.txt`, `18-braces.md` | every guard glob x every tracked file and edge paths, `main`'s matcher against the head's; brace readings |
| `19-guard-mutants.txt` | matcher, compile-test and reach mutants |
| `20-hygiene.txt` | pattern scan of the five commits, the body, the fix comment and the author's logs (file:line and pattern only) |
| `21-added-comment-lines.txt` | comment lines added in the five commits |
| `22-gitleaks-scope-fake.txt` | a fake `scope=` value through both scan configs |
| `23-case-mutant-payments-lookahead.txt` | the new case's `catches` without one lookahead, against the payments override's lint output |
| `24-lint.log`, `25-qa-test.log` | `npm run lint`, `bash scripts/qa/qa.test.sh` |
| `attacks/n2-runner.txt` | the new case alone through the runner under each switch-off, and a module folder added later |
| `attacks/attack-table.txt` | each way to switch a rule off, the five lint cases judged on one root lint run |
| `attacks/<way>.variant`, `attacks/<way>.log` | the edit and lint's output for each way |
| `tools/` | the scripts that produced the above |
