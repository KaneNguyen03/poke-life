Author's fix evidence for PR #92 at ae12d74, answering review 6492444548 of 1d6846c (host paths and ports replaced by <checkout>, <run>, <scratch>, <api-port>, <web-port>, <db-port>, <port>, <db>).
b1/      stepsim.sh runs the scope step cut from a workflow file with that file's shell; *-1d6846c / old-* = 1d6846c2's step, head-* / new-* = this head's; red-1d6846c.txt = this head's run.test.mjs with 1d6846c2's workflow, run.mjs and lib.mjs (37/41)
s1/      s1-red-*: 1d6846c2's runner leaves Playwright's servers on the ports; sigterm/sigint: sigtest.mjs signals a running e2e check's group; s1-green-*: this head's runner on the same scenario
n1/      the reviewer's two wrong changes to e2e-scope.mjs, with this head's test (red) and 1d6846c2's (green)
tiers/   v1, db, pr with this head's runner (*-new) and 1d6846c2's (*-old, v1 and db); v-*-1d6846c.txt are the reviewer's per-case verdicts with 1d6846c2's runner
e2e/     the e2e tier: run 1 (seed timed out under load, not counted), runs 2-4 (3 and 4 with both cores busy)
checks/  this head's run.test.mjs, guards self-test, harness-change, doc links, qa-scripts
ci/      extract of the planted-defects-e2e job log of run 51538857439, job times, run links
