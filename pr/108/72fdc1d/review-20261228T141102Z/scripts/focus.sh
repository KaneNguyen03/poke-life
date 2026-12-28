#!/usr/bin/env bash
# focus.sh <label>: run the 38 new checks of qa.test.sh against <scratch>/mut
S=<scratch> Q=$S/mut/scripts/qa
{ sed -n '1,7p' "$Q/qa.test.sh"; echo "here=$Q"; sed -n '9,16p;102p;590,593p;686p;803,931p' "$Q/qa.test.sh"; echo 'echo "focused: $pass/$((pass + fail)) passed"'; } > "$S/focus-run.sh"
l=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s)
(ulimit -v 8388608; nice -n 10 timeout -k 5 600 bash "$S/focus-run.sh") > "$S/focus-out.txt" 2>&1
echo "$1 load=$l secs=$(( $(date +%s) - t0 )) $(tail -n 1 "$S/focus-out.txt") red: $(grep '^FAIL' "$S/focus-out.txt" | sed -E 's/ \(got .*//; s/^FAIL //' | cut -c1-90 | paste -sd ';')" | tee -a "$S/logs/08-mutants.txt"
