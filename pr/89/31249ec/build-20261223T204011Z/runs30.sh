#!/usr/bin/env bash
cd <checkout> || exit 2
S=<scratch>
mkdir -p "$S/out/runs"
summary="$S/out/runs/summary.txt"
: > "$summary"
for i in $(seq 1 30); do
  "$S/waitload.sh" >> "$summary"
  busy=""
  if [ "$i" -gt 20 ]; then
    bash -c 'while :; do :; done' &
    busy=$!
  fi
  t0=$(date +%s.%N)
  env -u ANTHROPIC_DEFAULT_FABLE_MODEL -u ANTHROPIC_BASE_URL -u ANTHROPIC_DEFAULT_OPUS_MODEL -u ANTHROPIC_AUTH_TOKEN \
    npx playwright test e2e/ai-suggest.spec.ts > "$S/out/runs/run-$i.log" 2>&1
  code=$?
  t1=$(date +%s.%N)
  if [ -n "$busy" ]; then kill "$busy"; wait "$busy" 2>/dev/null; fi
  counts=$(grep -E '^\s+[0-9]+ (passed|failed|flaky|skipped)' "$S/out/runs/run-$i.log" | tr -s ' ' | tr '\n' ' ')
  printf 'run %d exit=%d busy=%s wall=%.1fs load=%s %s\n' "$i" "$code" "${busy:-none}" "$(echo "$t1 - $t0" | bc)" "$(cut -d' ' -f1 /proc/loadavg)" "$counts" >> "$summary"
done
echo done >> "$summary"
