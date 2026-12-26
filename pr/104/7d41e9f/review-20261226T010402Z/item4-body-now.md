## Why

#101 fixed the restore, the backup, the nightly jobs and the API's error reports after the reviews of #91, and named eight mutants as planted cases for a harness pull request (its `Tradeoffs`). #103 left out seven more mutants of #99 that a test on `main` kills (its `Tradeoffs`). Until each is a case, the test that kills it can be weakened unseen.

## What changed

- Seven deploy cases, from #99's mutants: `p88-deploy-restore-signals-not-ignored` (A2, #88 T4), `p88-deploy-tunnel-start-in-terminal-group` (A4, N19), `p88-deploy-migration-status-unmapped` (A6, N12), `p88-deploy-cannot-resolve-names-no-command` (A11, N20), `p99-deploy-db-start-status-unmapped` (Q6) and `p99-deploy-pull-status-unmapped` (Q7) (#99 QA S1), `p88-current-not-ignored` (Q10, #88 N4).
- Eight cases #101 named, sourced to #91's reviews: `p91-restore-open-session`, `p91-restore-incoming-without-force`, `p91-restore-report-interruptible`, `p91-backup-no-db-wait`, `p91-backup-impossible-date`, `p91-job-no-db-wait`, `p91-job-failure-not-reported` (job `deploy-script`, one test of `restore.test.mjs`, `backup.test.mjs` or `job.test.mjs`), and `p91-sentry-follows-redirect` (job `unit`, the `ops` test).
- Each saved by `add-case.mjs` from `main` (`76b0c9a0`), each `CAUGHT`. Every node pattern is the title as it is; none needs escaping or anchoring.
- `evals/planted/README.md`: two table rows; the deploy recipe now covers the restore, backup and job tests, what their tests need, and the signal margin of the three new signal cases.

## Scope

`evals/planted/cases/p88-*`, `p99-*` and `p91-*` (15 new folders, 30 files) and `evals/planted/README.md`. No runner, workflow, test or product file.

## Tradeoffs

- The two no-wait cases name the "tries the database 36 times" test, not "waits … as after a boot": the second catches its mutant only by its `>= 5 s` assertion, which a slow run could pass; the first fails on the exit status.
- Three patches remove a line that has a twin in the same file (`deploy.sh:54`/`:89`, `restore.sh:94`/`:138`, `poke-life-job.sh:42`/`:46`). If that line itself changes, the runner applies the patch to the twin, and the case reads `SURVIVED`, not `STALE`. Both are red; the others go `STALE`.

## Blast Radius

From the merge on, the required `planted-defects` job runs the fifteen on every pull request: 30.5 s on CI (15 checks and 14 baselines; this head 97/97, runner 491 s, job 519 s, against 423 to 679 s for the runner and 443 to 709 s for the job over the last 20 runs of `planted-defects`). A red case means a change to one of the four scripts, `.gitignore`, the API's Sentry sender or their tests let a break through, or renamed its test.

## Verification

In the [verification comment](https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8075354321), and the review's answer at `7d41e9f0` in [this one](https://github.com/KaneNguyen03/poke-life/pull/104#issuecomment-8080679270): each case's runs (30 and 30 for a signal or timer case, 20 and 20 otherwise) with loads, the line naming each test, the STALE probe, tier `pr`, the guards and CI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)




