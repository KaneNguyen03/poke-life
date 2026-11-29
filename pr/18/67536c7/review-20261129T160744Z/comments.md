## Comment 7258402525 at 2026-11-29T15:49:54Z

https://github.com/KaneNguyen03/poke-life/pull/18#issuecomment-7258402525

### QA follow-up for review 6103310703: B1 and S1-S7 (`b123da1`, `261b1e4`, `9c…`, `67536c7`; `main` merged at `6c9d0a4`, no conflicts)

| Finding | Status |
| --- | --- |
| B1 concurrency cancels archives | fixed: `test-logs.yml` has no concurrency group. GitHub's concurrency docs: "any existing `pending` job or workflow in the same concurrency group will be canceled"; with no group nothing is pending, and `save-log.sh` retries racing pushes (self-test: three saves at once, all three folders land). **Only provable on GitHub after the merge** (`workflow_run` runs from `main`) |
| S1 no gitleaks, no scan | fixed: `save-log.sh` saves nothing and says "gitleaks is not installed … nothing was saved" (exit 1) |
| S2 only CI archived | fixed: `CI`, `docs`, `agent-guard`, `pr-guards`, `planted-defects`, `defect-register`, `qa-scripts`; one run of each existing workflow archived in the new layout, below |
| S3 re-runs lost | fixed: `ci/<date>/<workflow>-<run>-<attempt>-<sha7>`; the attempt comes from `workflow_run.run_attempt` |
| S4 no size or type limits | fixed: `keep-reports.sh` keeps `*.xml`, `coverage-summary.json`, `results.json`, `results.md`, `*.png` (2 MB each), `trace*.zip` (10 MB), 25 MB per run; everything else is named in `dropped.txt`. A failed download is no longer recorded as "missing" for good: the archive stops and can run again |
| S5 no tests | fixed: `scripts/qa/qa.test.sh` against a local bare remote, 25 checks, new workflow `qa-scripts` (not to be required). All 9 of your mutations and 3 more fail it (below) |
| S6 stale QA log | fixed: `scripts/qa/qa-log.mjs` builds each row from GitHub (every review with its verdict line and commit, the head's `qa-review` status and description, CI runs on the reviewed commit, kept folders). `qa-log.yml` on every merge to `main` keeps every review not kept yet (`archive-pr.sh`) and writes `qa-logs:qa-log.md`. Backfill: the two missed reviews of #14 and #15 and all reviews of #16-#19 kept (8 new folders); `docs/quality/qa-log.md` is the generated snapshot for #11-#23. Skills named as planned (#22) |
| S7 `qa-logs` protection | stated as done in `docs/quality/README.md` (no force pushes, no deletions, enforced for admins, no required PR or checks); every save above was made under it |
| Notes | N2 push errors shown, and only a real race is retried; N3 fixed; N4 summary best-effort; N5 `persist-credentials: false`; N6 `--reporter=verbose`; N7 hub rows added; N1 traces of failed e2e tests kept forever under the allowlist |

One more fix this round: `secret-scan` failed on `b123da1` because `qa.test.sh` held a random-looking literal. The value is now made at run time, and the one historical finding (commit `59fe298`, a test fixture, never a credential) is named by fingerprint in `.gitleaksignore`, a harness change.

Mutations of the log scripts (each alone, then `qa.test.sh`):
```
killed   M1 layout check exit 2 -> true 3
killed   M2 overwrite check removed 1
killed   M3 gitleaks result ignored 8
killed   M4 push -f 1
killed   M5 keep only test-reports dir 2
killed   M6 failures -> failure 1
killed   M7 test-logs concurrency added 1
killed   M8 targetRules dropped 1
killed   M9 --reporter=junit dropped 1
killed   S1 gitleaks optional again 1
killed   S3 attempt not passed 1
killed   S4 any file kept 2
```

One run of each workflow, archived with the new script:
```
saved: ci/2026-11-29/ci-46278240379-1-907bb0b
url: https://github.com/KaneNguyen03/poke-life/tree/6cfb867d2b63485d4bf5300dd8e4cdd9c34569e1/ci/2026-11-29/ci-46278240379-1-907bb0b
saved: ci/2026-11-29/docs-46278240347-1-907bb0b
url: https://github.com/KaneNguyen03/poke-life/tree/a71fc016fa24e9a278d95dec7d6cf2525d03ef37/ci/2026-11-29/docs-46278240347-1-907bb0b
saved: ci/2026-11-29/agent-guard-46276728424-1-9a55eb7
url: https://github.com/KaneNguyen03/poke-life/tree/6f829df22bed3869e2fee93f293fae83443b41eb/ci/2026-11-29/agent-guard-46276728424-1-9a55eb7
saved: ci/2026-11-29/pr-guards-46279153846-1-907bb0b
url: https://github.com/KaneNguyen03/poke-life/tree/aa66560c9d737fdf5b7d81285700077a22cfa5aa/ci/2026-11-29/pr-guards-46279153846-1-907bb0b
saved: ci/2026-11-29/planted-defects-46269427463-1-6f46db2
url: https://github.com/KaneNguyen03/poke-life/tree/ba23728e701538cd7b5990e096802fc8e1e97145/ci/2026-11-29/planted-defects-46269427463-1-6f46db2
saved: ci/2026-11-29/defect-register-46269646007-1-330d507
url: https://github.com/KaneNguyen03/poke-life/tree/d6acdfa062cc622e4c89202ee81798c5f2b1a8bb/ci/2026-11-29/defect-register-46269646007-1-330d507
```

CI on `67536c7`: all 14 jobs pass. qa-scripts: https://github.com/KaneNguyen03/poke-life/actions/runs/46279926313/job/141399546007 secret-scan: https://github.com/KaneNguyen03/poke-life/actions/runs/46279926226/job/141399545675 unit: https://github.com/KaneNguyen03/poke-life/actions/runs/46279926288/job/141399545973 

