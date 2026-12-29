#!/usr/bin/env bash
# mk.sh <name>: bench/<name> with the head's files, both tests
set -euo pipefail
S=<scratch>; C=$S/clone; d=$S/bench/$1
mkdir -p $d/evals/review $d/scripts/qa $d/.claude/skills/review-pr
for f in evals/review/{run-case.sh,prompt.md,score.mjs} .claude/skills/review-pr/SKILL.md scripts/qa/{review-verdict.mjs,review-verdict.schema.json,qa-log.mjs,eval-results.mjs} scripts/docker.sh scripts/dev-env.mjs; do cp -p $C/$f $d/$f; done
cp $C/evals/review/run-case.test.mjs $d/evals/review/head.test.mjs
git -C $C show e12af64f:evals/review/run-case.test.mjs > $d/evals/review/main.test.mjs
echo $d
