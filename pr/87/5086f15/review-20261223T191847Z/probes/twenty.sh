#!/usr/bin/env bash
# 20 runs of e2e/ai-suggest.spec.ts at the head; runs 15-20 with one core kept busy by a node loop that starts
# after the load check and is killed by its own pid when the run ends.
set -u
S=<scratch>
OUT=$S/logs/30-twenty.txt
: > "$OUT"
for i in $(seq 1 20); do
  if [ "$i" -ge 15 ]; then
    "$S/step.sh" "30-run-$i" bash -c 'node -e "for(;;){}" & b=$!; echo "busy core pid $b"; sleep 2; npx playwright test e2e/ai-suggest.spec.ts; c=$?; kill "$b"; echo "busy core stopped"; exit $c' > /dev/null
  else
    "$S/step.sh" "30-run-$i" npx playwright test e2e/ai-suggest.spec.ts > /dev/null
  fi
  code=$?
  res=$(grep -E "^\s+[0-9]+ (passed|failed|flaky)" "$S/logs/30-run-$i.log" | tr -s ' ' | tr '\n' ' ')
  busy=$(grep -o "busy core pid [0-9]*" "$S/logs/30-run-$i.log")
  echo "run $i exit $code ${busy:+($busy)} $res | $(sed -n 2p "$S/logs/30-run-$i.log" | cut -c1-36)" | tee -a "$OUT"
done
echo TWENTY DONE >> "$OUT"
