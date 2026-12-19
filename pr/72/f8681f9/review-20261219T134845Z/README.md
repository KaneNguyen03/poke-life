# QA review of #72 at f8681f9 — logs

Run in a fresh scratch clone of `f8681f9864e921a07a788ff669186016a17d072c`; that head holds
`main` `ef6b8a9`, so the merge with `main` is the head itself. Paths are redacted: `<scratch>`
is the scratch folder, `<runner-worktree>` is the planted runner's own worktree, `<home>` is the
user's home folder.

| File | What it shows |
| --- | --- |
| `logs/01-runner-selftest-head.txt` | `node evals/planted/run.test.mjs` at the head, without `npm ci` as CI runs it: 28/28, `ok #65 S1` |
| `logs/02-npm-ci.txt` | `npm ci` (the lockfile, nothing new) |
| `logs/03-lint-head.txt` | `npm run lint` at the head: exit 0 (started at a 1-minute load of 10.8, above the brief's limit) |
| `logs/04-planted-p65-main-runner.txt`, `logs/planted-p65/` | p65 through `main`'s runner, as CI calls it: REDEFINED, CAUGHT, evidence line, `results.md` row; the real lint log |
| `logs/05-guards.txt` | guards self-test 90/90, doc links, plan scope, PR title, scorer self-test 65/65 |
| `logs/06-ci-checks.txt`, `logs/06b-check-runs.txt`, `logs/08-planted-jobs.txt` | CI on the head |
| `logs/07-required-checks.txt` | `main`'s required status checks |
| `logs/09-hygiene.txt` | added-comment grep, gitleaks, commit messages, private-detail scan |
| `logs/10-hole-a-no-case.txt` | (a) new `stats` folder importing `users` internals, no case: self-test exit 1 |
| `logs/11-hole-b-selftest.txt`, `logs/12-hole-b-runner.txt`, `logs/planted-b/` | (b) rule off for `src/modules/stats/**`, a case for `stats`: self-test green; honest case SURVIVED (runner exit 1); a case whose `catches` also accepts the `orders` line CAUGHT |
| `logs/13-hole-c-selftest.txt`, `logs/14-hole-c-runner.txt`, `logs/planted-c/` | (c) rule on, the case: self-test green, CAUGHT, runner exit 0 |
| `logs/15-hole-forms.txt` | nested folder, folder with no `.module.ts`, a dotted name, a file directly under `modules/`, a case in a tier no job runs |
| `logs/16-pr16-plan-scope.txt` | plan-scope for a PR 16 that adds a case, with and without naming it under `## Scope` |
| `logs/20-weakenings.txt`, `logs/21-weakenings-p65.txt` | weakenings of the check and of p65's `catches`, each judged by the self-test |
| `logs/30-p65-regex-cut-logs.txt` | p65's `catches` (main, head, two weakened forms) against the real lint log with each of the 11 lines cut, and whole-text probes |
| `logs/31-p65-R1-src-common-off.txt`, `logs/planted-p65-R1/` | rule off for `src/common/**`: p65 FAILED_OTHERWISE, runner exit 1 |
| `logs/32-p65-R2-all-module-folders-off.txt`, `logs/planted-p65-R2/` | rule off for `src/modules/**` (only the `src/common` line left): FAILED_OTHERWISE, runner exit 1; the evidence cell still shows the `src/common` line |
| `logs/diff.txt` | `git diff origin/main...HEAD` |
| `tools/` | the scripts and fixtures that made these logs |
