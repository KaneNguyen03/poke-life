#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.w4iPIPuJhh
id="$1"; wt="$2"; shift 2
log="$S/logs/mutants/$id-$(basename "$wt").txt"
mkdir -p "$S/logs/mutants" "$S/tmp"
git -C "$wt" checkout -q -- scripts
{
  echo "mutant: $id"
  echo "tree: $(git -C "$wt" rev-parse HEAD) ($(basename "$wt"))"
  if [ "$id" != none ]; then node "$S/bin/mutate.mjs" "$wt" "$id" || exit 1; fi
  echo "change:"; git -C "$wt" diff -- scripts
  echo "command: (cd <$(basename "$wt")> && $*)"
  echo "started: $(date -u +%FT%TZ), $(uptime)"
} > "$log" 2>&1
s=$(date +%s)
(cd "$wt" && TMPDIR="$S/tmp" "$S/bin/gate.sh" "$@") > "$log.out" 2>&1
code=$?
{
  echo "exit code: $code, $(( $(date +%s) - s ))s"
  echo "result lines:"
  grep -E "^(✔|✖)|^ℹ (pass|fail)|^FAIL|^qa scripts self-test|AssertionError|^ok   (a failing|and its|and the failing|a passing)|^gate:" "$log.out"
} >> "$log"
git -C "$wt" checkout -q -- scripts
left="$(ps -eo pid=,args= | grep -F "$S/tmp/" | grep -v grep || true)"
[ -z "$left" ] || { echo "LEFTOVER processes:"; echo "$left"; } >> "$log"
tail -n +1 "$log" | sed -n '/^exit code/,$p'
homes="$(find "$S/tmp" -maxdepth 1 -name 'allure-run-test-*' 2>/dev/null)"
[ -z "$homes" ] || { echo "LEFTOVER temp homes:"; echo "$homes"; } >> "$log"
