#!/usr/bin/env bash
set -u
cd "$(dirname "$0")/clone" || exit 1
O=../out
MAIN=905cfc5f061527271e5f88e17a257bb3b2a5b44b
FIX=5ef069d05b97243fc94e36461afec8f03f16bd83
P=evals/planted/cases/p13-fee-25000/defect.patch
CATCHES='FAIL .* > quoteBowl > prices the plan bowl: 705 kcal, fee \+ Σ price × portions'
REVIEW='https://github.com/KaneNguyen03/poke-life/pull/73#pullrequestreview-6424616616'

step() { echo; echo "\$ $*"; "$@"; echo "exit=$?"; }
add_case() {
  step node evals/planted/add-case.mjs --id "$1" --pr 73 --review "$REVIEW" \
    --finding "N1: add-case reports a CAUGHT case as not caught" \
    --defect "The bowl fee becomes 25,000" --job unit \
    --check "npm test -w @poke-life/domain" --catches "$CATCHES"
}
waitload() {
  local t0=$SECONDS l
  while :; do
    l=$(cut -d' ' -f1 /proc/loadavg)
    if awk "BEGIN{exit !($l <= 6)}"; then break; fi
    if [ $((SECONDS - t0)) -ge 480 ] && awk "BEGIN{exit !($l < 8)}"; then break; fi
    sleep 15
  done
  echo "load before the run: $(cut -d' ' -f1-3 /proc/loadavg), waited $((SECONDS - t0)) s"
}

{
  git --version; node --version; echo "HEAD $(git rev-parse HEAD)"; uptime
} > "$O/01-env.log" 2>&1

{
  step git checkout -q --detach "$MAIN"
  step git checkout -q "$FIX" -- evals/planted/run.test.mjs
  step git diff --stat HEAD
  node evals/planted/run.test.mjs; echo "exit=$?"
  step git checkout -q "$MAIN" -- evals/planted/run.test.mjs
  step git status --porcelain
} > "$O/02-selftest-red-main-lib-with-new-test.log" 2>&1

waitload > "$O/03-case-by-hand-at-main.log" 2>&1
{
  sleep 2
  step git apply "$P"
  step mkdir evals/planted/cases/p73-n1-by-hand
  echo '$ git diff --full-index HEAD -- . :!evals/planted > evals/planted/cases/p73-n1-by-hand/defect.patch'
  git diff --full-index HEAD -- . ':!evals/planted' > evals/planted/cases/p73-n1-by-hand/defect.patch; echo "exit=$?"
  node -e '
    const [id, review, catches] = process.argv.slice(1);
    const c = { id, source: { pr: 73, review, finding: "N1: add-case reports a CAUGHT case as not caught" },
      defect: "The bowl fee becomes 25,000",
      check: { job: "unit", command: "npm test -w @poke-life/domain", catches } };
    require("fs").writeFileSync(`evals/planted/cases/${id}/case.json`, JSON.stringify(c, null, 2) + "\n");
  ' p73-n1-by-hand "$REVIEW" "$CATCHES"
  step cat evals/planted/cases/p73-n1-by-hand/case.json
  step git apply -R evals/planted/cases/p73-n1-by-hand/defect.patch
  step git update-index -q --refresh
  step node evals/planted/run.mjs --only p73-n1-by-hand --tier pr
  step rm -r evals/planted/cases/p73-n1-by-hand
  step git status --porcelain
} >> "$O/03-case-by-hand-at-main.log" 2>&1

for i in 1 2 3; do
  {
    echo "HEAD $(git rev-parse HEAD)"
    sleep 2
    [ "$i" = 1 ] && step git apply "$P"
    step git status --porcelain
    add_case p73-n1-run
    step git status --porcelain
    step test -e evals/planted/cases/p73-n1-run
  } > "$O/04-red-$i-add-case-at-main.log" 2>&1
done

step git checkout -q --detach "$FIX" > "$O/05-checkout-fix.log" 2>&1
step git status --porcelain >> "$O/05-checkout-fix.log" 2>&1

for i in 1 2 3; do
  waitload > "$O/06-green-$i-add-case-at-fix.log" 2>&1
  {
    echo "HEAD $(git rev-parse HEAD)"
    sleep 2
    [ "$i" = 1 ] || step git apply "$P"
    step git status --porcelain
    add_case "p73-n1-green-$i"
    step git status --porcelain
    step ls "evals/planted/cases/p73-n1-green-$i"
  } >> "$O/06-green-$i-add-case-at-fix.log" 2>&1
done

{
  echo "HEAD $(git rev-parse HEAD)"
  node evals/planted/run.test.mjs; echo "exit=$?"
} > "$O/07-selftest-green-at-fix.log" 2>&1
echo done
