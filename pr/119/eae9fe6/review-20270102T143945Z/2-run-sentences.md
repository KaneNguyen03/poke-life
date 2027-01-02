Every sentence or step at eae9fe6c that tells someone to run the review eval, or could start it.

| Place | What it says now | Starts a paid run without Kane's word? |
| evals/review/README.md:10-14 | a full run happens again whenever those files change; then: two allowed, both made, a new full run needs Kane's word first | no |
| evals/review/README.md:60-61 | "A full run": only on the server, and only on Kane's word | no |
| evals/review/README.md:68-72 | the command block of a full run | no, under the sentence above |
| evals/review/README.md:77 | a case that left an exit.txt: remove its folder and run the case again | no, inside a full run |
| evals/review/README.md:81, 118 | what run-case.sh does for one case; CASE_PROBE=1 runs a probe | describes; says nothing of Kane's word (N2) |
| evals/review/README.md:387 | a change to the dataset changes what a paid run is measured against | no |
| docs/quality/README.md:341-343 | an agent on the server runs every case, scores and saves | describes; links the README above |
| docs/quality/README.md:504-505 | a review case follows in a harness pull request | no |
| docs/quality/README.md:507-512 | "When the review eval runs again": after a change; then: two made, a new full run needs Kane's word first | no |
| scripts/qa/eval-trend.mjs:86 | STALE page: a new full run needs Kane's word first | no |
| scripts/qa/eval-trend.mjs:104 | --check prints "STALE: ... changed", no instruction | no |
| docs/README.md:41-42 | index rows of the cases and the trend page | no |
| scripts/guards/harness-change.mjs:43, .github/workflows/pr-guards.yml:152 | the reviewer re-runs each changed check, each file listed | does not name the eval; lists run-case.sh when it changes (N2) |
| .claude/skills/review-pr/SKILL.md step 4 | a changed check path is trusted only after that path ran | the same (N2) |
| .github/workflows/planted-defects.yml:59 | score.test.mjs | no model call |
| .github/workflows/qa-log.yml:54 | eval-trend.mjs --save | no model call |
| scripts/qa/qa.test.sh:1076-1077 | eval-trend.test.mjs; run-case.test.mjs with a stub session | no model call |
| evals/skills/README.md, run-trial.sh | the skill trials, another evaluation; no sentence asks for a new run | no |
| package.json scripts, other workflows, AGENTS.md, docs/decisions.md, docs/v2-plan.md | nothing | no |
