#!/usr/bin/env bash
# runs.sh <scratch> <name>...: each name is control-<n>, a mutant id of mutate.py, or S1-out (save-log.sh at
# 4667e98 under main's qa.test.sh). One whole qa.test.sh each, in order, in <scratch>/mut, after the load gate.
set -uo pipefail
S="$1"; shift
m="$S/mut"
[ -d "$m" ] || git clone -q "$S/clone" "$m"
mkdir -p "$S/out/runs"
gate() {
  local waited=0 load
  while :; do
    load="$(cut -d' ' -f1 /proc/loadavg)"
    if awk -v l="$load" -v w="$waited" 'BEGIN { exit !(l <= 6 || (w >= 480 && l < 8)) }'; then echo "$load $waited"; return; fi
    sleep 30; waited=$((waited + 30))
  done
}
for name in "$@"; do
  git -C "$m" checkout -q -- scripts/qa
  case "$name" in
    control-*) ;;
    S1-out) cp "$S/old/scripts/qa/save-log.sh" "$m/scripts/qa/save-log.sh" ;;
    *) python3 "$S/tools/mutate.py" "$m" "$name" || continue ;;
  esac
  read -r load waited < <(gate)
  o="$S/out/runs/$name.txt"
  { echo "run $name at $(git -C "$m" rev-parse --short=7 HEAD); 1-min load at start $load after $waited s of waiting"
    echo "--- diff"; git -C "$m" diff --stat; git -C "$m" diff | head -c 4000; echo "--- output"; } > "$o"
  s=$SECONDS
  (cd "$m" && env -u GH_TOKEN -u GITHUB_TOKEN -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_API_KEY -u GITHUB_ACTIONS bash scripts/qa/qa.test.sh) >> "$o" 2>&1
  rc=$?
  echo "--- exit $rc seconds $((SECONDS - s))" >> "$o"
  printf '%s exit=%s %s seconds=%s start-load=%s\n' "$name" "$rc" "$(grep -oE 'self-test: [0-9]+/[0-9]+ passed' "$o" | tail -1)" "$((SECONDS - s))" "$load" >> "$S/out/runs/summary.txt"
  grep '^FAIL' "$o" | cut -c1-220 | sed "s/^/    $name | /" >> "$S/out/runs/summary.txt"
done
git -C "$m" checkout -q -- scripts/qa
git -C "$m" status --porcelain | grep -q . && echo "mut clone not clean" >> "$S/out/runs/summary.txt"
exit 0
