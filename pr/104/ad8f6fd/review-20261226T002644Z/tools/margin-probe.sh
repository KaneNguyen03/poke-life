#!/usr/bin/env bash
# inject a pause before the signal of a timer-bound test (scratch clone only), run clean and patched, revert
set -uo pipefail
S=<scratch>; C=$S/clone; out=$S/logs/item3-margin-probe.txt
cd $C; [[ -z $(git status --porcelain) ]] || { echo dirty; exit 9; }
probe() { # id testfile line delay
  local id=$1 tf=$2 line=$3 d=$4 cf=$C/evals/planted/cases/$1/case.json pf=$C/evals/planted/cases/$1/defect.patch
  local cmd; cmd=$(node -p "require('$cf').check.command")
  sed -i "${line}s/^\(\s*\)process\.kill/\1await sleep($d); process.kill/" "$tf"
  for mode in clean patched; do
    [[ $mode == patched ]] && git apply "$pf"
    local o=$S/logs/margin-$id-$d-$mode.txt l; l=$(cut -d' ' -f1 /proc/loadavg)
    nice -n 10 bash -c "$cmd" > $o 2>&1; local rc=$?
    printf '%s pause %s ms before %s:%s, %s: load %s exit %s; %s; %s\n' "$id" "$d" "${tf##*/}" "$line" "$mode" "$l" "$rc" \
      "$(node $S/tools/judge.mjs $cf $o | cut -f2)" \
      "$(awk '/failing tests:/{s=1} s && /(!==|did not match|ESRCH|timed out)/{print; exit}' $o | sed -E 's/^\s+//' | cut -c1-90)" >> $out
    [[ $mode == patched ]] && git apply -R "$pf"
  done
  git checkout -q -- "$tf"; [[ -z $(git status --porcelain) ]] || { echo "revert failed" >> $out; exit 9; }
}
probe p88-deploy-restore-signals-not-ignored infra/test/deploy.test.mjs 395 2200
probe p88-deploy-restore-signals-not-ignored infra/test/deploy.test.mjs 395 2800
probe p88-deploy-tunnel-start-in-terminal-group infra/test/deploy.test.mjs 434 1200
probe p88-deploy-tunnel-start-in-terminal-group infra/test/deploy.test.mjs 434 1800
probe p91-restore-report-interruptible infra/test/restore.test.mjs 394 1500
probe p91-restore-report-interruptible infra/test/restore.test.mjs 394 2300
