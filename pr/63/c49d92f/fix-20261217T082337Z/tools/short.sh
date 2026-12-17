#!/usr/bin/env bash
f=scripts/qa/qa.test.sh
A=$(grep -n 'saving the same files to a folder that holds them' $f | cut -d: -f1)
L1=$(grep -n '^hooked()' $f | cut -d: -f1); L2=$(grep -n '^kill "\$l7"' $f | cut -d: -f1)
L3=$(grep -n 'S3 outside GitHub Actions' $f | cut -d: -f1)
[ "$L3" -gt "$L2" ] && L2=$L3
{ sed -n "1,${A}p" $f; sed -n "${L1},${L2}p" $f | grep -v 'sig/who\|S3 a token in the author'; echo 'echo "pass=$pass fail=$fail"'; } > scripts/qa/short.test.sh
