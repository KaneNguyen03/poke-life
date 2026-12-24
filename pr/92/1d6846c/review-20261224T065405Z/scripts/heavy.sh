#!/bin/bash
# Heavy e2e steps, one at a time, load-gated. Usage: heavy.sh <stage>
S=<scratch>
cd $S/clone || exit 1
N="$S/bin/noai"
gate() {
  local start=$(date +%s)
  while :; do
    local l=$(cut -d' ' -f1 /proc/loadavg) waited=$(( $(date +%s) - start ))
    awk -v l=$l 'BEGIN{exit !(l<=6)}' && break
    [ $waited -ge 480 ] && awk -v l=$l 'BEGIN{exit !(l<9)}' && break
    sleep 20
  done
  echo "$(date -u +%H:%M:%S) load $(cut -d' ' -f1-3 /proc/loadavg) start $1" | tee -a $S/logs/heavy-gate.log
}
spec=e2e/ai-suggest.spec.ts
panel=apps/web/src/features/ai-suggest/SuggestPanel.tsx
clean() { [ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "clone not clean"; git status --porcelain; exit 1; }; }
case $1 in
e2e-run2)
  gate e2e-run2
  ( time $N node evals/planted/run.mjs --tier e2e --timeout 180 --out $S/out/e2e-2 ) > $S/logs/e2e-run2.log 2>&1
  echo "exit $?"; echo "load end $(cut -d' ' -f1-3 /proc/loadavg)" >> $S/logs/e2e-run2.log ;;
e2e-run3-busy)
  gate e2e-run3-busy
  sh -c 'while :; do :; done' & p1=$!
  sh -c 'while :; do :; done' & p2=$!
  echo "busy loops pids $p1 $p2" | tee -a $S/logs/e2e-run3.log
  ( time $N node evals/planted/run.mjs --tier e2e --timeout 180 --out $S/out/e2e-3 ) >> $S/logs/e2e-run3.log 2>&1
  code=$?
  echo "load end $(cut -d' ' -f1-3 /proc/loadavg)" >> $S/logs/e2e-run3.log
  kill $p1 $p2; sleep 1; ps -p $p1,$p2 -o pid= || echo "busy loops $p1 $p2 stopped" | tee -a $S/logs/e2e-run3.log
  echo "exit $code" ;;
fullspec)
  clean
  for id in none p87-suggest-ingredients-reread-on-mount p87-suggest-guard-released-before-reread p87-suggest-reread-removed p87-suggest-reread-skipped-before-first-read p89-suggest-count-before-first-read; do
    gate fullspec-$id
    [ $id = none ] || git apply evals/planted/cases/$id/defect.patch || { echo "apply failed $id"; exit 1; }
    { echo "== $id"; git diff --stat; $N npm run build > /dev/null 2>&1; echo "build exit $?";
      CI=1 FORCE_COLOR=0 $N npx --no-install playwright test $spec 2>&1 | tail -60; echo "playwright exit ${PIPESTATUS[0]}"; } > $S/logs/fullspec-$id.log 2>&1
    git checkout -- $panel; clean
    echo "$id: $(grep -E '^\s+[0-9]+ (passed|failed|flaky)' $S/logs/fullspec-$id.log | tr -s ' ' | tr '\n' ';') failing: $(grep -oE '^\s+[0-9]+\) \[chromium\] › e2e/ai-suggest.spec.ts:[0-9]+' $S/logs/fullspec-$id.log | grep -oE 'spec.ts:[0-9]+' | sort -u | tr '\n' ' ')"
  done ;;
weak)
  clean; cp $spec $S/spec.orig
  while read name id expr; do
    gate weak-$name
    sed -i "$expr" $spec
    { echo "== $name: $id, sed '$expr'"; git diff -U0 $spec | grep -E '^[-+][^-+]' | cut -c1-120;
      $N node evals/planted/run.mjs --only $id --timeout 180 --out $S/out/weak-$name 2>&1 | grep -E '^(baseline|CAUGHT|SURVIVED|FAILED|BASELINE|TIMED|planted|problem)' | cut -c1-200; } > $S/logs/weak-$name.log 2>&1
    cp $S/spec.orig $spec; clean
    cat $S/logs/weak-$name.log
  done <<'EOF'
M6 p87-suggest-ingredients-reread-on-mount 386d
M13 p87-suggest-guard-released-before-reread 364d
X1a p87-suggest-reread-removed 351d
X1b p87-suggest-reread-removed 357,370d;351d
X2 p87-suggest-reread-skipped-before-first-read 422,425d
S1 p89-suggest-count-before-first-read 422,425d
EOF
  ;;
weak-extra)
  clean; cp $spec $S/spec.orig
  name=$2 id=$3 expr=$4
  gate weak-$name
  sed -i "$expr" $spec
  { echo "== $name: $id, sed '$expr'"; git diff -U0 $spec | grep -E '^[-+][^-+]' | cut -c1-120;
    $N node evals/planted/run.mjs --only $id --timeout 180 --out $S/out/weak-$name 2>&1 | grep -E '^(baseline|CAUGHT|SURVIVED|FAILED|BASELINE|TIMED|planted|problem)' | cut -c1-200; } > $S/logs/weak-$name.log 2>&1
  cp $S/spec.orig $spec; clean
  cat $S/logs/weak-$name.log ;;
grep-count)
  T=$S/gcases; rm -rf $T; mkdir -p $T
  src=evals/planted/cases/p87-suggest-reread-removed
  for v in "two|a press" "none|no test has this title"; do
    name=p92-g-${v%%|*}; g=${v#*|}; mkdir -p $T/$name; cp $src/defect.patch $T/$name/
    G="$g" node -e "const c=require('./$src/case.json'); c.id='$name'; c.check.command=c.check.command.replace(/-g \"[^\"]*\"/, '-g \"'+process.env.G+'\"'); require('fs').writeFileSync('$T/$name/case.json', JSON.stringify(c,null,2))"
  done
  grep -h '"command"' $T/*/case.json | cut -c1-200
  for name in p92-g-two p92-g-none; do
    gate $name
    $N node evals/planted/run.mjs --cases $T --head-cases $T --only $name --timeout 180 > $S/logs/$name.log 2>&1
    echo "== $name exit $?"; grep -E '^(baseline|BASELINE|CAUGHT|planted|problem)|No tests found|[0-9]+ passed' $S/logs/$name.log | cut -c1-200
  done ;;
timeout-demo)
  gate timeout-demo
  $N node evals/planted/run.mjs --only p87-suggest-reread-removed --timeout 36 --out $S/out/timeout-demo > $S/logs/timeout-demo.log 2>&1
  echo "exit $?"; grep -E '^(baseline|BASELINE|CAUGHT|TIMED_OUT|planted|problem)|ran past' $S/logs/timeout-demo.log | cut -c1-200 ;;
esac
