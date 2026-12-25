Confirmation review of #103 at 23b382652d5c9b4c913c56d8e1d75f4aa6c57ce0 (one commit on ff4a0627, README only).
Paths are masked: <scratch> is the review's scratch folder.

readme-round2.diff          git diff ff4a0627 23b38265
checks/item1-diff.txt       the stat and the empty diff of evals/planted/cases
checks/item2-runner-*.txt   one runner run (p88-deploy-padded-key, its test renamed in the clone so the run has a problem): stdout and stderr apart
checks/item3-e2e-commands.txt  the six e2e cases' commands (3 distinct)
checks/node-pattern-probe.txt  Node 26: an unanchored --test-name-pattern runs a title and the title it begins; ^...$ runs one
checks/light-checks.txt     plan-scope, pr-title, doc-links, gitleaks, the comment grep
checks/pr-checks.txt        gh pr checks 103
ci/planted-jobs*.{tsv,txt}  the four planted jobs on 23b38265: ids, times, the steps that wrote a job summary
ci/item4-e2e-jobs.txt       every planted-defects-e2e job on a head of #100 and #101: runner line and job seconds
