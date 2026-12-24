Independent QA review of poke-life #90 at cb994f94ffde5d626f4ea445257a9e1bea6e8145 (merged with main 20148396: same tree).
Paths are redacted: <scratch> is the review's scratch folder, <planted-run> the runner's temporary worktree.

runs/run-test.log               node evals/planted/run.test.mjs (31/31)
runs/only-run1.log, only1/      node evals/planted/run.mjs --only <the 12 ids> --out ... (12/12 CAUGHT), one Vitest log per case
runs/only-repeat-{1,2,3}.log    the same 12 cases three more times in a row
runs/full-pr-run.log, full/     node evals/planted/run.mjs --tier pr --out ... (74/74 CAUGHT, 1846 s here)
runs/catches-exact.txt          each case's catches compiled with flags im against the 27 FAIL lines of SuggestPanel.test.tsx
runs/vitest-list-expanded.txt   those 27 test names (vitest list, it.each expanded)
runs/patched-panel.jsonl        what the panel renders with each defect.patch applied (probes/zz-probe.test.tsx): rows per card on
                                each page/asked pair, and the closed panel's body class, status class and text, form hidden, cards
runs/weaken.jsonl               each test weakening (the diff of SuggestPanel.test.tsx) and the runner's result for its case
                                (probes/weaken.py); P1 and P2 skip one language pair of the row test
runs/leftout.jsonl              two breaks left out by the cap and the five browser-only breaks, each made in SuggestPanel.tsx,
                                then npm test -w @poke-life/web (probes/leftout.py)
runs/web-unit-baseline.txt      npm test -w @poke-life/web on the clean tree (636 passed)
runs/guards-local.txt           pr-title.mjs, plan-scope.mjs --pr 90, harness-change.mjs
runs/guards-selftest.txt        node scripts/guards/guards.test.mjs (94/94)
runs/gitleaks.txt               gitleaks git . --log-opts=origin/main..cb994f94
runs/check-runs.tsv             every check run on cb994f94 (name, conclusion, start, end, sha, id)
ci/*-extract.txt                lines cited from the CI job logs on cb994f94 (job ids in check-runs.tsv)
