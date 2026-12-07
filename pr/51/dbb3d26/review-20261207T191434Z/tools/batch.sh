#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.w4iPIPuJhh
R=$S/bin/runmut.sh
Q=(systemd-run --user --scope --quiet -p CPUQuota=25%)
SIG=(node --test --test-reporter=spec --test-name-pattern 'S2: an interrupt at the load gate' --test-name-pattern 'S2: TERM' --test-name-pattern 'S2: a signal case whose wait times out' scripts/qa/allure.test.mjs)
S4=(node --test --test-reporter=spec --test-name-pattern 'S4: the recording time comes from the run' --test-name-pattern 'S4: one recording result per feature' scripts/qa/allure.test.mjs)
QA=(env GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh)
step() { echo "== $1 $(basename "$2") ${3:-}"; "$R" "$1" "$2" "${@:4}"; }
for m in none K1 K2 K3 K4 D1 O1 O2 O3 O14 O15 PA PB PC M6 M7 M8 M9 M10; do
  echo "== $m mut"; "$R" "$m" $S/mut "${SIG[@]}"
done
cp $S/logs/mutants/O3-mut.txt $S/logs/mutants/O3-mut-noquota.txt; cp $S/logs/mutants/O3-mut.txt.out $S/logs/mutants/O3-mut-noquota.txt.out
echo "== O3 mut quota"; "$R" O3 $S/mut "${Q[@]}" "${SIG[@]}"
cp $S/logs/mutants/O3-mut.txt $S/logs/mutants/O3-mut-quota.txt; cp $S/logs/mutants/O3-mut.txt.out $S/logs/mutants/O3-mut-quota.txt.out
for m in O9 O10 O11; do echo "== $m mut"; "$R" "$m" $S/mut "${S4[@]}"; done
for m in O4 O5 O6; do echo "== $m mut"; "$R" "$m" $S/mut $S/bin/ran-harness.sh scripts/qa/qa.test.sh; done
for m in O8 M1 M2 M3 M4 M5; do echo "== $m mut"; "$R" "$m" $S/mut "${QA[@]}"; done
echo "batch done"
