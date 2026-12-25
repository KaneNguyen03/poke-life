# QA re-review of #100 at 8fcd7b3da4d2e414870dfbb6f107a6df5c433e6b: logs

Scratch clone of the head merged with `main` 1ef51ea5 (a fast-forward: tree 0c9be20b). Machine paths
are `<scratch>`, ports `<web-port>`, `<api-port>`, `<db-port>`. Builds: `dist-head` (the head's web
build), `dist-patch` (the head with the case's `defect.patch` applied by hand, i18n.tsx blob
800fe19f), `dist-sync` and `dist-sync-patch` (a `setState` in a `useLayoutEffect` on the builder page,
without and with the patch: `runs/mutant-sync.diff`).

| File | What it holds |
| --- | --- |
| `runs/sets.log` | every set: build, mode, load at start and end, busy-loop pids and their stop, summary |
| `runs/*.classified.txt` | one line per attempt: case, attempt, status, duration, which read failed (`committed`, `painted`, both) |
| `reports/*.json` | Playwright's JSON report of each set (each fresh invocation separately) behind the classification |
| `runs/runner-p100.log`, `runs/runner-verdicts.txt` | `node evals/planted/run.mjs --tier e2e --only p100-lang-set-after-first-paint`, five runs |
| `runs/tier-e2e.txt` | `node evals/planted/run.mjs --tier e2e`, the six cases once |
| `runs/e2e-suite.txt` | `npx playwright test`, the whole suite |
| `runs/checks.txt` | lint, typecheck, npm test with counts |
| `runs/guards-hygiene.log`, `runs/guards-selftest.txt` | pr-title, plan-scope --pr 100, harness-change, gitleaks, added-comment and internal-marker greps; guards self-test |
| `ci-extracts/ci-8fcd7b3d.txt` | CI on the head: planted-defects-e2e scope decision, verdicts and step times; plan-scope; e2e |
| `probes/*` | the classifier, the set runner, the runner loop and the mutant script |
