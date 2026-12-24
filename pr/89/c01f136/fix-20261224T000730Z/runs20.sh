#!/usr/bin/env bash
cd <checkout> || exit 2
S=<scratch>
mkdir -p "$S/out2/runs"
summary="$S/out2/runs/summary.txt"
: > "$summary"
for i in $(seq 1 20); do
  "$S/waitload.sh" >> "$summary"
  busy=""
  if [ "$i" -gt 10 ]; then
    bash -c 'while :; do :; done' &
    busy="$!"
    bash -c 'while :; do :; done' &
    busy="$busy $!"
  fi
  t0=$(date +%s.%N)
  env -u ANTHROPIC_DEFAULT_FABLE_MODEL -u ANTHROPIC_BASE_URL -u ANTHROPIC_DEFAULT_OPUS_MODEL -u ANTHROPIC_AUTH_TOKEN \
    npx playwright test e2e/ai-suggest.spec.ts > "$S/out2/runs/run-$i.log" 2>&1
  code=$?
  t1=$(date +%s.%N)
  for p in $busy; do kill "$p"; wait "$p" 2>/dev/null; done
  counts=$(grep -E '^\s+[0-9]+ (passed|failed|flaky|skipped)' "$S/out2/runs/run-$i.log" | tr -s ' ' | tr '\n' ' ')
  printf 'run %d exit=%d busy=%s wall=%.1fs load=%s %s\n' "$i" "$code" "${busy:-none}" "$(echo "$t1 - $t0" | bc)" "$(cut -d' ' -f1 /proc/loadavg)" "$counts" >> "$summary"
  if grep -qE "✘ .*a press while the builder" "$S/out2/runs/run-$i.log"; then echo "stopped: run $i, the changed test failed" >> "$summary"; break; fi
done
echo done >> "$summary"
