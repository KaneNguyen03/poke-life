#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.RxHMPPvMfH; clone="$S/clone"
w="$(mktemp -d "$S/priv/glf.XXXXXX")"
sed -n '/^pass=0; fail=0$/,/^ran() {$/p' "$clone/scripts/qa/qa.test.sh" > "$w/fns.sh"
sed -n '/^ran() {$/,/^}$/p' "$clone/scripts/qa/qa.test.sh" | tail -n +2 >> "$w/fns.sh"
printf 'line one of a failing run\nline two\n' > "$w/run.txt"
mk() { mkdir -p "$w/$1"; printf '#!/bin/sh\n%s\n' "$2" > "$w/$1/gitleaks"; chmod 700 "$w/$1/gitleaks"; }
mk exit2 'exit 2'
mk exit1norep 'exit 1'
mk exit0garbage 'for a; do case "$p" in --report-path) echo "not json" > "$a";; esac; p="$a"; done; exit 0'
mk exit1range 'for a; do case "$p" in --report-path) echo "[{\"RuleID\":\"x\",\"StartLine\":99,\"EndLine\":99}]" > "$a";; esac; p="$a"; done; exit 1'
mk hang 'sleep 30'
cnt="$w/round"; echo 0 > "$cnt"
mk everyround "r=\$(( \$(cat $cnt) + 1 )); echo \$r > $cnt; for a; do case \"\$p\" in --report-path) echo \"[{\\\"RuleID\\\":\\\"stub-rule\\\",\\\"StartLine\\\":\$r,\\\"EndLine\\\":\$r}]\" > \"\$a\";; esac; p=\"\$a\"; done; exit 1"
mkdir -p "$w/missing"; for tool in node mktemp cat rm bash mkdir; do ln -s "$(command -v $tool)" "$w/missing/$tool"; done
run() { local name="$1" path="$2" rc="$3"
  echo 0 > "$cnt"
  local s0=$(date +%s.%N)
  out="$(cd "$clone" && here="$clone/scripts/qa" t="$w/t" PATH="$path" /usr/bin/timeout 10 bash -c 'mkdir -p "$t"; source "$1"; ran "$2" "stub label" "$3"; echo "counts pass=$pass fail=$fail"' _ "$w/fns.sh" "$rc" "$w/run.txt" 2>&1)"; code=$?
  printf '%-14s ran %s  exit %-3s %4.1fs  | %s\n' "$name" "$rc" "$code" "$(echo "$(date +%s.%N) - $s0" | bc)" "$(printf '%s' "$out" | tr '\n' '/')"
  echo "    left in t: $(ls -A "$w/t" 2>/dev/null | wc -l)"; rm -rf -- "$w/t"
}
for rc in 0 1; do
  [ -n "${ONLY_MISSING:-}" ] || run real "$PATH" $rc
  run missing "$w/missing" $rc
  [ -n "${ONLY_MISSING:-}" ] && continue; for s in exit2 exit1norep exit0garbage exit1range everyround hang; do run $s "$w/$s:$PATH" $rc; done
done
rm -rf -- "$w"
