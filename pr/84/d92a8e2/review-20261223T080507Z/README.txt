Independent QA review of PR #84 at d92a8e2ef619d8ec4124af7a49836b79d4a73eb7 (merged with main e77ecf8: same tree, 8b37e72).
00-head.txt              head, merge-tree equals the tested tree, diff stat
02-selftest-head.txt     map self-test at the head: 10/10, exit 0
03-features.tsv          featureFor over all 130 tracked test files, main's map vs the head's: counts per feature, the 5 moved, every file
04-breaks.tsv            break table (H*, M0, D*, V*, P*, F1, E*): change, exit, failing test, assertion; 04-breaks-paths.txt the row-test path each one failed on; 04-breaks-full.txt full output
05-guards.txt            plan-scope, pr-title, harness-change, guards self-test, doc-links (+ self-test), module-table, no-exists-only-tests, no-env-files, features.mjs head vs main
06-lint.txt              npm run lint (all workspaces + prettier)
07-config-typecheck-test.txt  @poke-life/config typecheck and tests (99/99)
08-job-breaks.txt        lint, prettier and typecheck each broken once on the map
09-hygiene.txt           added comments, changed files, gitleaks, tracked env files, private detail in the diff
10-pr-checks.txt, 11-check-runs.tsv  CI on the head, by name
12-ci-extracts.txt       cited lines of the unit, plan-scope, harness-change, pr-title, lint, guards-selftest and docs-links job logs
13-pr20-shape.tsv        featureFor on PR 20-shaped and neighbouring paths, main vs head
14-reporter.txt          real Vitest runs with the Allure reporter into a scratch folder (no upload): AI unit tests and two PR 20-shaped probes
scripts/                 the scripts that produced 03, 04 and 13
