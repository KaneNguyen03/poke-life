#!/usr/bin/env bash
set -u
V=<scratch>
cd <checkout>
TITLE="test(evals): send the S1 signal once the stub session has started"
load() { cut -d' ' -f1 /proc/loadavg; }
run() {
  local name="$1"; shift
  local s=$(date +%s)
  while ! awk -v l="$(load)" 'BEGIN { exit !(l <= 10) }' && [ $(( $(date +%s) - s )) -lt 360 ]; do sleep 10; done
  local l=$(load) waited=$(( $(date +%s) - s )) at=$(date -u +%FT%TZ) t0=$(date +%s)
  timeout -k 10 900 nice -n 10 "$@" > "$V/log/check-$name.out" 2>&1
  local rc=$?
  printf 'check\t%s\tload=%s\twaited=%ss\t%s\t%ss\texit=%s\t%s\n' "$name" "$l" "$waited" "$at" "$(( $(date +%s) - t0 ))" "$rc" "$(tail -1 "$V/log/check-$name.out" | cut -c1-200)" >> "$V/log/runs.tsv"
}
run guards-selftest node scripts/guards/guards.test.mjs
run pr-title node scripts/guards/pr-title.mjs --title "$TITLE"
run plan-scope node scripts/guards/plan-scope.mjs --title "$TITLE" --body-file "$V/pr-body.md"
run harness-change node scripts/guards/harness-change.mjs
run gitleaks gitleaks git . -c .gitleaks.toml --log-opts="d40075335..HEAD"
run lint npm run lint
