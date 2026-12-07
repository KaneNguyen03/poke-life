#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.GSpUVA5OMX
R=$S/bin/runmut.sh
Q=(systemd-run --user --scope --quiet -p CPUQuota=25%)
SIG=(node --test --test-reporter=spec --test-name-pattern 'S2: an interrupt at the load gate' --test-name-pattern 'S2: TERM' scripts/qa/allure.test.mjs)
S4=(node --test --test-reporter=spec --test-name-pattern 'S4: the recording time comes from the run' --test-name-pattern 'S4: one recording result per feature' scripts/qa/allure.test.mjs)
step() { echo "== $1 $(basename "$2")"; "$R" "$@"; }
step O1 $S/mut "${SIG[@]}"
step O2 $S/mut "${SIG[@]}"
step O3 $S/mut "${SIG[@]}"
cp $S/logs/mutants/O3-mut.txt $S/logs/mutants/O3-mut-noquota.txt; cp $S/logs/mutants/O3-mut.txt.out $S/logs/mutants/O3-mut-noquota.txt.out
step O3 $S/mut "${Q[@]}" "${SIG[@]}"
cp $S/logs/mutants/O3-mut.txt $S/logs/mutants/O3-mut-quota.txt; cp $S/logs/mutants/O3-mut.txt.out $S/logs/mutants/O3-mut-quota.txt.out
step D1 $S/mut "${SIG[@]}"
step D1 $S/base "${SIG[@]}"
step O15 $S/mut "${SIG[@]}"
step O14 $S/mut "${SIG[@]}"
step none $S/mut "${S4[@]}"
step O9 $S/mut "${S4[@]}"
step O10 $S/mut "${S4[@]}"
step O11 $S/mut "${S4[@]}"
for m in O4 O5 O6; do step $m $S/mut $S/bin/ran-harness.sh scripts/qa/qa.test.sh; done
step O8 $S/mut env GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh
echo "batch2 done"
