#!/usr/bin/env bash
set -u
S=<scratch>/stub
C=<scratch>/clone
for how in "INT to the runner" "TERM to the runner" "TERM to the process group" "INT to the process group"; do
  store="$S/stores/live-${how// /-}"; tmp="$S/tmp/live-${how// /-}"; mark="$S/mark-${how// /-}"
  rm -rf -- "$store" "$tmp" "$mark" "$mark.started"; mkdir -p "$tmp"
  setsid env -i "HOME=$HOME" "PATH=$S/bin:/usr/local/bin:/usr/bin:/bin" LANG=C.UTF-8 "TMPDIR=$tmp" \
    ANTHROPIC_BASE_URL=http://gw-fake.example.internal:8443/v1/tenant-fake-7731 \
    ANTHROPIC_AUTH_TOKEN=fake-token-value-for-redaction-test-0001 STUB_MODE=slow "STUB_MARK=$mark" \
    bash "$C/evals/review/run-case.sh" rv-v1-s5-jwt-secret-fallback "$store" > "$S/live.out" 2>&1 &
  pid=$!
  for i in $(seq 1 200); do [ -e "$mark.started" ] && break; timeout 0.1 tail -f /dev/null; done
  case "$how" in
    "INT to the runner") kill -INT "$pid" ;;
    "TERM to the runner") kill -TERM "$pid" ;;
    "TERM to the process group") kill -TERM -- "-$pid" ;;
    "INT to the process group") kill -INT -- "-$pid" ;;
  esac
  wait "$pid"; rc=$?
  printf '%s during the session\texit %s\tsession ran to its end: %s\t%s\n' "$how" "$rc" "$([ -e "$mark" ] && echo yes || echo no)" "$(node "$S/check.mjs" "$store" "$tmp")"
done
