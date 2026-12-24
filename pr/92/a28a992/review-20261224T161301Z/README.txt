Independent QA re-review of #92 at a28a9922955134d3b67fa5eca7f5e0d22b8b5575 (main 601ecc57, not behind).
Paths and ports are redacted: <scratch> is the scratch folder, <run-dir> a runner worktree, <api-port>/<web-port>/<db-port> this clone's ports, <side-*> those of a second local repo.

logs/
  npm-ci.log, run-test.log            npm ci; node evals/planted/run.test.mjs (41/41)
  ff-old-code.log                     this head's run.test.mjs with 1d6846c2's run.mjs, lib.mjs and workflow (37/41)
  wf-mutants.log, mutant-*.log        edits to the workflow (shell: bash, the refusal, both, the probe) and to e2e-scope.mjs (N1), each with run.test.mjs
  scope-sim.log                       the e2e scope step cut from the YAML, run with GitHub's shell for `shell: bash` (scripts/scope-sim.sh): B1 inputs, failing base scripts, N3 probe
  probe-sigterm.log, probe-sigint.log  SIGTERM / SIGINT sent to a running e2e check's process group (scripts/probe-signal.mjs)
  budget-28.log, budget-42.log, after-timeout.log  the runner past a short budget on X1, then a correct case
  sig-toys.log                        toy v1 checks: ignores SIGINT, ends between signals, normal
  port-before.log, port-left.log, port-midrun.log  PORT_HELD: a foreign listener before the run; a check that leaves a listener; a foreign listener mid-run
  interrupt.log                       SIGINT to the runner while an e2e check runs its test
  v1-*.log, db-*.log, pr-*.log        tiers with this head's runner and main 601ecc57's, same tree (compare-gate.log: start load, exit, seconds)
  v-<tier>-<runner>.txt               verdict per case, sorted
  e2e-run1..3.log                     --tier e2e --timeout 180 three times; run 3 with two busy loops of mine (pids in the log, stopped after)
  weak-*.log                          each case with the named test's catching assertion(s) deleted (sed in the log)
  guards.log, gitleaks.log, pr-checks.txt, removed.txt
  ci-extract-*.txt                    lines cited from CI job logs (full logs are kept by archive-review.sh)
out/                                  --out folders (results.json, results.md, one log per case)
scripts/                              the scripts that ran the above

Left out: out/db-head/ and out/db-main/ p14-check-subtotal-nonneg-dropped.log, p14-check-total-at-least-subtotal.log and p14-check-total-dropped.log (gitleaks generic-api-key false positives on test output); their verdict lines are in logs/db-head.log and logs/db-main.log.
