#!/usr/bin/env bash
# n1.sh <label> <n>: make p13-fee-25000's defect by hand, record it with add-case.mjs, report, clean up
set -u
c=<scratch>/clone
cd "$c" || exit 9
id="p73-qa-n1-$1-$2"
echo "### run $id at $(git rev-parse --short HEAD), git $(git --version | cut -d' ' -f3)"
perl -e "select(undef,undef,undef,2.2)"; git apply evals/planted/cases/p13-fee-25000/defect.patch || exit 9
node evals/planted/add-case.mjs --id "$id" --pr 73 \
  --review 'https://github.com/KaneNguyen03/poke-life/pull/73#pullrequestreview-6424616616' \
  --finding 'N1 repro' --defect 'The bowl fee becomes 25,000' --job unit \
  --check 'npm test -w @poke-life/domain' \
  --catches 'FAIL .* > quoteBowl > prices the plan bowl: 705 kcal, fee \+ Σ price × portions' 2>&1 \
  | grep -E 'CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE|Command failed|not caught|saved|caught,|Error'
st=${PIPESTATUS[0]}
echo "add-case exit $st"
echo "status after: $(git status --porcelain | tr '\n' ' ')"
if [ -d "$c/evals/planted/cases/$id" ]; then echo "case saved: $(ls "$c/evals/planted/cases/$id" | tr '\n' ' ')"; rm -rf -- "$c/evals/planted/cases/$id"; fi
if ! git diff --quiet -- packages/domain/src/bowl.ts; then git apply -R evals/planted/cases/p13-fee-25000/defect.patch; fi
git update-index -q --refresh
echo "status cleaned: [$(git status --porcelain | tr '\n' ' ')]"
