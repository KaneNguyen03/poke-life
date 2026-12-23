#!/usr/bin/env bash
set -u
S=<scratch>/stub
C=<scratch>/clone
R=$C/evals/review
OUT=$S/inject.txt
: > "$OUT"
n=0
runv() {
  local label="$1" after="$2" action="$3" extra_path="${4:-}" mode="${5:-}"
  n=$((n + 1))
  local store="$S/stores/$n" tmp="$S/tmp/$n"
  rm -rf -- "$store" "$tmp"; mkdir -p "$tmp"
  python3 - "$R/run-case.sh" "$R/run-case.v.sh" "$after" "$action" <<'EOF'
import sys
src, dst, after, action = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
lines = open(src).read().split('\n')
if after > 0:
    lines.insert(after, action)
open(dst, 'w').write('\n'.join(lines))
EOF
  chmod +x "$R/run-case.v.sh"
  env -i "HOME=$HOME" "PATH=${extra_path:+$extra_path:}$S/bin:/usr/local/bin:/usr/bin:/bin" LANG=C.UTF-8 "TMPDIR=$tmp" \
    ANTHROPIC_BASE_URL=http://gw-fake.example.internal:8443/v1/tenant-fake-7731 \
    ANTHROPIC_AUTH_TOKEN=fake-token-value-for-redaction-test-0001 \
    "FULL_STORE=$store" "STUB_MODE=$mode" \
    bash "$R/run-case.v.sh" rv-v1-s5-jwt-secret-fallback "$store" > "$S/last.out" 2>&1
  local rc=$?
  local printed; printed=$(grep -cE 'gw-fake|fake-token|203\.0\.113|2001:db8' "$S/last.out")
  printf '%s\texit %s\trunner-output-values %s\t%s\n' "$label" "$rc" "$printed" "$(node "$S/check.mjs" "$store" "$tmp")" | tee -a "$OUT"
}
for after in 66 67 69 72 73 74 118 119 120 121 122 123; do
  for act in false 'kill -TERM $$' 'kill -INT $$' 'kill -HUP $$'; do
    runv "after line $after: $act" "$after" "$act"
  done
done
runv "inside the redaction: TERM to the runner after the writes" 107 "process.kill(process.ppid, 'SIGTERM');"
runv "inside the redaction: crash after the first file is written" 106 "if (!globalThis.once) { globalThis.once = 1; throw new Error('crash after one write'); }"
for after in 66 74 121; do runv "after line $after: SIGKILL" "$after" 'kill -KILL $$'; done
runv "store disk full (mkdir, mktemp, cp, mv into the store fail)" 0 "" "$S/fullbin"
runv "review.md unreadable (000)" 0 "" "" unreadable
runv "review.md read-only (444)" 0 "" "" readonly
runv "probe.md unreadable after review.md" 0 "" "" probefail
runv "control: no fault" 0 ""
rm -f -- "$R/run-case.v.sh"
