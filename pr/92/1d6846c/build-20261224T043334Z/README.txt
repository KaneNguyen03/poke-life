Author's evidence for PR #92 at 1d6846c (paths and ports of the host replaced by <checkout>, <run>, <scratch>, <db-port>, <api-port>, <web-port>, <db>).
by-hand/    each break applied to main's SuggestPanel.tsx with breaks.py, web build, the whole e2e/ai-suggest.spec.ts (CI=1)
add-case/   node evals/planted/add-case.mjs for each case (addcase.py holds the exact flags)
steady/     the e2e tier five times in a row (steady.sh); runs 4 and 5 with two busy loops
tier-pr/    node evals/planted/run.mjs --tier pr with this head's runner
selftest/   run.test.mjs against main's runner, and against a copy with a made-up tier
scope/      the workflow's scope step run locally on a Markdown-only commit and on this head
ci/         extracts of the planted-defects and planted-defects-e2e job logs of run 51503807010
guards/     guards self-test, doc links, qa-scripts self-test, npm run lint
