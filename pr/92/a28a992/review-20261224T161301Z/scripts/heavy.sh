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
clean() { [ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "clone not clean"; git status --porcelain; exit 1; }; }
e2e() {
  local n=$1
  ( time $N node evals/planted/run.mjs --tier e2e --timeout 180 --out $S/out/e2e-$n ) >> $S/logs/e2e-run$n.log 2>&1
  local code=$?
  echo "load end $(cut -d' ' -f1-3 /proc/loadavg)" >> $S/logs/e2e-run$n.log
  echo "e2e run $n exit $code"; $S/bin/leftovers.sh <api-port> <web-port> | tee -a $S/logs/e2e-run$n.log
}
case $1 in
e2e-runs)
  for n in 1 2; do gate e2e-run$n; e2e $n; done
  gate e2e-run3-busy
  sh -c 'while :; do :; done' & p1=$!
  sh -c 'while :; do :; done' & p2=$!
  echo "busy loops pids $p1 $p2" | tee -a $S/logs/e2e-run3.log
  e2e 3
  kill $p1 $p2; sleep 1; ps -p $p1,$p2 -o pid= || echo "busy loops $p1 $p2 stopped" | tee -a $S/logs/e2e-run3.log
  echo "removed: busy loops pids $p1 $p2" >> $S/logs/removed.txt ;;
weak)
  clean; cp $spec $S/spec.orig
  while read name id expr; do
    gate weak-$name
    sed -i "$expr" $spec
    { echo "== $name: $id, sed '$expr'"; git diff -U0 $spec | grep -E '^[-+][^-+]' | cut -c1-120;
      $N node evals/planted/run.mjs --only $id --timeout 180 --out $S/out/weak-$name 2>&1 | grep -E '^(baseline|CAUGHT|SURVIVED|FAILED|BASELINE|TIMED|PORT_HELD|planted|problem)' | cut -c1-200; } > $S/logs/weak-$name.log 2>&1
    cp $S/spec.orig $spec; clean
    cat $S/logs/weak-$name.log
  done <<'EOF'
M6 p87-suggest-ingredients-reread-on-mount 386d
M13 p87-suggest-guard-released-before-reread 364,365d
X1 p87-suggest-reread-removed 357,370d;351d
X2 p87-suggest-reread-skipped-before-first-read 422,425d
S1 p89-suggest-count-before-first-read 422,425d
EOF
  $S/bin/leftovers.sh <api-port> <web-port> ;;
esac
