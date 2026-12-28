#!/usr/bin/env bash
# driver.sh: paced, one at a time: 5 mutants of the block, 10 block runs at the head, 1 full qa.test.sh
S=<scratch>
res=$S/logs/06-runs.txt
pace() { local t0; t0=$(date +%s); while :; do awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN { exit !(l <= 10) }' && break; [ $(( $(date +%s) - t0 )) -ge 360 ] && break; sleep 60; done; waited=$(( $(date +%s) - t0 )); }
block() { # <label> <repo dir>
  local Q="$2/scripts/qa" out="$S/logs/block-$1.txt"
  { sed -n '1,7p' "$Q/qa.test.sh"; echo "here=$Q"; sed -n '9,16p;102p;590,593p;686p;803,951p' "$Q/qa.test.sh"; echo 'echo "block: $pass/$((pass + fail)) passed"'; } > "$S/block-run.sh"
  pace; local l t0; l=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s)
  (ulimit -v 8388608; nice -n 10 timeout -k 5 600 bash "$S/block-run.sh") > "$out" 2>&1
  echo "$1 load=$l waited=${waited}s secs=$(( $(date +%s) - t0 )) $(tail -n 1 "$out") red: $(grep '^FAIL' "$out" | sed -E 's/ \(got .*//; s/^FAIL //' | cut -c1-110 | paste -sd ';')" >> "$res"
}
mutate() { # <label> <file> <old> <new>
  local p="$S/mut/scripts/qa/$2"
  python3 -I -c 'import sys; p,o,n=sys.argv[1:]; s=open(p).read(); assert s.count(o)==1, s.count(o); open(p,"w").write(s.replace(o,n))' "$p" "$3" "$4" || { echo "$1 NOT APPLIED" >> "$res"; return; }
  block "$1" "$S/mut"
  git -C "$S/mut" checkout -q -- .
}
mutate m03-no-head-sha-check rebuild-run-logs.sh 'if [ "$head" != "$sha" ] || [ "$status" != completed ]; then' 'if [ "$status" != completed ]; then'
mutate m04-no-completed-check rebuild-run-logs.sh 'if [ "$head" != "$sha" ] || [ "$status" != completed ]; then' 'if [ "$head" != "$sha" ]; then'
mutate m05-page-1000 rebuild-run-logs.sh '.total_count <= 100 then' '.total_count <= 1000 then'
mutate m07-fill-symlink-ok save-log.sh 'elif ! { [ -f "$at" ] && [ ! -L "$at" ] && {' 'elif ! { [ -f "$at" ] && {'
mutate m11-any-403-limited rebuild-run-logs.sh "[ \"\$status\" = 403 ] && { grep -qi 'rate limit' \"\$work/h\" \"\$work/r/err\" || [ \"\$(hdr x-ratelimit-remaining)\" = 0 ]; }" '[ "$status" = 403 ]'
for i in 1 2 3 4 5 6 7 8 9 10; do block "head-$i" "$S/clone"; done
pace; l=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s)
(cd "$S/clone" && nice -n 10 timeout -k 5 3000 bash scripts/qa/qa.test.sh) > "$S/logs/full.txt" 2>&1
echo "full load=$l waited=${waited}s rc=$? secs=$(( $(date +%s) - t0 )) $(tail -n 1 "$S/logs/full.txt") fails: $(grep '^FAIL' "$S/logs/full.txt" | cut -c1-200 | paste -sd ';')" >> "$res"
echo DONE >> "$res"
