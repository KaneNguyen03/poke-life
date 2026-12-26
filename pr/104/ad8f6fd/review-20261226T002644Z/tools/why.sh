#!/usr/bin/env bash
# tally the first error line of each patched run per case
cd <scratch>/logs/runs
for d in */; do d=${d%/}
  for f in $d/*-patched-*.txt; do
    [[ -f $f ]] || continue
    awk '/failing tests:|FAIL .*>/{s=1} s && /(!==|did not match|ESRCH|timed out|Command failed|Test timed out|not ok|Expected .* to have)/{gsub(/[0-9]{4,}/,"N"); print; exit}' "$f" | sed -E 's/^\s+//' | cut -c1-150
  done | sort | uniq -c | sed "s#^#$d: #"
done
