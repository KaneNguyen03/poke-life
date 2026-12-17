# QA review logs: PR 65 at 424927276faec1680372379e018d721e4a71a89b

Machine paths are replaced: `<scratch>` is the review's scratch folder, `<clone>` the scratch clone of the head
(it holds `main` 505f810), `<main-clone>` a clone of `main` 505f810 whose scripts judged as CI's base copy,
`<mutant-clone>` a second clone of the head used for mutants, `<planted-worktree>` the runner's own worktree.
CodeRabbit's comments are not copied here; `12-ci-checks.txt` has its check link with the `scope=` value redacted.

| File | What |
| --- | --- |
| `00-own-attack-list.md` | my list of ways to switch a rule off, written before reading the PR's account |
| `01-npm-ci.log` | install |
| `02-uptime.txt` | load at the start |
| `03`..`09b` | guards self-test, doc-links, module table, title, scope (head's and `main`'s copies) |
| `10-gitleaks-history.log` | gitleaks over `origin/main..HEAD` with `main`'s config |
| `11-runner-selftest.log` | planted runner self-test |
| `12-ci-checks.txt` | `gh pr checks 65` |
| `13-planted-pr.log`, `13-planted-pr/` | the `pr` tier, `main`'s runner judging the head's tree |
| `14-matcher-diff.txt` | every guard glob x every tracked file and edge paths, `main`'s matcher against the head's |
| `15-braces.md` | brace globs: `main`, head, bash, minimatch |
| `16`, `17` | hygiene scans of the commits and of the author's logs (file:line and pattern only) |
| `18-mask-probe-head.txt`, `18b-mask-probe-main.txt` | `archive-review.sh` on a stub `gh` and a throwaway remote, per form |
| `19-scan-rules-unchanged.txt` | blob ids of `save-log.sh` and the scan rules, `main` and head |
| `20-ci-planted-times.tsv`, `21-ci-planted-head-lines.txt` | CI's own `planted-defects` times and the head's p62 lines |
| `22-guard-mutants.txt`, `23-g2-nested.txt` | matcher, compile-test and pin mutants |
| `24-added-comment-lines.txt`, `25-harness-change-main.txt` | added comment lines; `main`'s harness list for the PR |
| `26-mask-mutants.txt`, `27-mask-block-on-main-script.txt` | mask mutants; the new `qa.test.sh` block on `main`'s script |
| `30`..`35` | lint, typecheck, unit, build, lint again |
| `36-qa-test.log` | `bash scripts/qa/qa.test.sh` |
| `attacks/attack-table.txt` | each way to switch a rule off, the four cases judged on one root lint run |
| `attacks/<way>.variant`, `attacks/<way>.log` | the edit and lint's output for each way |
| `attacks/followups.txt` | the runner on key ways, the unrelated failure, the inline comment, the every-module case |
| `attacks/case-mutants.txt` | `case.json` mutants through the runner |
| `tools/` | the scripts that produced the above (`attack.sh`, `variants.sh`, `followups.sh`, `case-mutants.sh`, `matcher-diff.mjs`, `braces.mjs`, `guard-mutants.mjs`, `mask-probe.sh`, `mask-mutants.sh`, `hygiene*.sh`, `job-times.sh`, `redact.sh`) |
