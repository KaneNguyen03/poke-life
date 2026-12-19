# QA review (closing confirmation) of #72 at d09abc5 — logs

Run in a fresh scratch clone of `d09abc53bda203640ccc936a9085ba620a059bc6`, which holds `main`
`ef6b8a9`, so the merge with `main` is the head itself. Paths are redacted: `<scratch>` is the
scratch folder, `<runner-worktree>` the planted runner's own worktree, `<home>` the user's home.
Every lint and planted run started at a 1-minute load of 6 or less (`tools/gate.sh`).

| File | What it shows |
| --- | --- |
| `logs/01-runner-selftest-head.txt` | `node evals/planted/run.test.mjs` at the head, no `npm ci`: 29/29, `ok #65 S1, #72 S1`, `ok #72 N1` |
| `logs/10-s1-cases-selftest.txt` | branch `qa-b2` (rule off for `src/modules/stats/**`, `stats` importing `users` internals): the self-test with one `stats` case at a time: honest, two evasion attempts (A1 position, A2 domain), the first round's evasive case, tier `db`, target-only and non-folder-target `catches` |
| `logs/11-forms.txt` | the first round's forms on the head: `nightly` tier, nested, no `.module.ts`, dotted names, a file directly under `modules/` |
| `logs/12-b2-runner.txt`, `logs/planted-b2/` | the planted runner on `qa-b2` with the honest case and A1, A2: honest SURVIVED, A1 and A2 CAUGHT, runner exit 1 |
| `logs/20-weakenings.txt` | weakenings of the check and of p65's `catches`, each judged by the self-test |
| `logs/04-planted-p65-main-runner.txt`, `logs/planted-p65/` | p65 through `main`'s runner as CI calls it: baseline `npm run lint` passes, REDEFINED, CAUGHT with its evidence line |
| `logs/05-guards.txt` | guards self-test, doc links, plan scope, PR title, scorer self-test, gitleaks |
| `logs/06-ci-checks.txt`, `logs/06b-check-runs.txt`, `logs/08-planted-jobs.txt` | CI on the head |
| `logs/07-required-checks.txt` | `main`'s required status checks |
| `logs/09-hygiene.txt` | added-comment grep, the two new commits, private-detail scan |
| `logs/02-npm-ci.txt` | `npm ci` (the lockfile, nothing new) |
| `logs/diff-since-f8681f9.txt` | `git diff f8681f9..d09abc5` |
| `tools/` | the scripts and patches that made these logs |
