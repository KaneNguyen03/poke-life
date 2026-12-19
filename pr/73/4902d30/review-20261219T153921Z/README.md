# QA review of #73 at 4902d30

Independent review logs of `docs(plan): each new module folder brings its planted lint case; 15's unavailable ingredient`,
commit 4902d30daef08e420116b10ecdd9261a331a8218 (merged with main f045848: the same tree). Paths are redacted:
`<scratch>` is the scratch folder, `<clone>` the clone in it. Scratch branches were local and never pushed.

| File | What |
| --- | --- |
| 01-06 | guards self-test, doc links, module table, PR title, plan scope and harness list for #73 |
| 07-ci-check-runs.log | the check runs on 4902d30, by name |
| 08-npm-ci.log | `npm ci` from the lockfile |
| 09-scratch-branches.txt | the files each scratch branch changes |
| 10-scope-runs.log | R1-R14: the scope guard as plans 15, 16, 17 and 21b would meet it, with 4902d30's and main's guards |
| 11-selftest-folder-no-case.log | the planted self-test with a `stats` folder and no case: fails, naming `stats` |
| 12, 12b, 12c | `add-case.mjs` for `p72-lint-module-edge-stats`: three runs, each stops at `git stash create` |
| 13-stash-create-stale-index.log | `git stash create` right after `git apply -R`, with and without `git update-index --refresh` |
| 14-run-only-stats.log | the same case written by hand: `run.mjs --only p72-lint-module-edge-stats`, CAUGHT |
| 15-stats-case-checks.log | with the case committed: self-test 29/29, scope guard as plan 16, Prettier, defect register, harness list, module table (fails: `stats` built), doc links |
| 16-ci-style-run-stats.log | the case run as `planted-defects` runs it (4902d30's runner, `--base`): new in this change, CAUGHT |
| 17-ops-row.log | ESLint on an `ops` file without and with an `ops` row; the module table with the row |
| 18-harness-first-route.log | the `stats` case alone in a harness PR: scope none, planted STALE |
| 19-hygiene.log | merge tree, changed files, gitleaks, added comment lines, tracked `.env` |
| 20-web-unavailable-test.log | the builder's two unavailable-ingredient tests |
| case/ | the scratch case and the `stats` module it patches |
| tools/ | the body used for the scope runs and the scope-run commands |
