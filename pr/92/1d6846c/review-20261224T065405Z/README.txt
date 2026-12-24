Independent QA review of #92 at 1d6846c258d7b7c844d79263ca84e1285bf98711 (main ff162132, not behind).
Paths are redacted: <scratch> is the scratch folder, <run-dir> a runner worktree, <api-port>/<web-port>/<db-port> this clone's ports.

logs/
  npm-ci.log, run-test.log          npm ci; node evals/planted/run.test.mjs (37/37)
  e2e-run1.log, e2e-run2.log        --tier e2e --timeout 180, twice at the machine's load
  e2e-run3.log                      the same with two busy loops of mine on both cores (pids in the log, stopped after)
  pr-head.log, pr-main.log          tier pr with this head's runner, then main's, same tree (compare-gate.log: start load, exit, seconds)
  db-*.log, v1-*.log                tiers db and v1, both runners
  v-<tier>-<runner>.txt             verdict per case, sorted; v-pr-ci-main.txt is CI's planted-defects job (main's runner) on this head
  ff-main-runner.log                this head's run.test.mjs against main's run.mjs/lib.mjs (+ export TIERS): 33/37
  scope-mutants.log                 nine wrong changes to e2e-scope.mjs, each with run.test.mjs (scope-mutant-*.log)
  unknown-tier.log, dataset-tiers.log  cases of tier "e2", "E2E", "" and none, through run.mjs and the dataset test
  scope-sim.log                     the workflow's scope step, cut from the YAML, run under bash -e as CI runs it (scripts/scope-sim.sh)
  fullspec-*.log, fullspec-table.txt  each defect applied by hand, npm run build, CI=1 playwright test e2e/ai-suggest.spec.ts
  catches-exact.txt                 which test headers each case's catches and -g match
  weak-*.log                        a case run with the named test's catching assertion(s) deleted (sed in the log)
  p92-g-two.log, p92-g-none.log     an e2e case whose -g matches two tests / none
  timeout-demo.log, after-orphan.log  a check stopped at its budget; the next correct check while its API server still held the port
  guards.log, plan-scope.log, gitleaks.log, pr-checks.txt, planted-defects-times.txt
  ci-extract-*.txt                  lines cited from CI job logs (the full logs are kept by archive-review.sh)
out/                                --out folders of the runs (results.json, results.md, one log per case)
scripts/                            the scripts that ran the above

Left out: out/db-head/ and out/db-main/ p14-check-subtotal-nonneg-dropped.log, p14-check-total-at-least-subtotal.log and p14-check-total-dropped.log (gitleaks generic-api-key false positives on test output); their verdict lines are in logs/db-head.log and logs/db-main.log.
