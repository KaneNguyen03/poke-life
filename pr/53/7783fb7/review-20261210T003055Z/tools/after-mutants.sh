#!/usr/bin/env bash
S=/tmp/tmp.RxHMPPvMfH; B=/tmp/tmp.XBf5icxtni
$S/tools/e2e-straddle.sh > $S/priv/e2e.log 2>&1
$S/tools/gate.sh > $S/logs/base-timing-gate.txt
(cd $B/clone && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash -c 's0=$(date +%s.%N); bash scripts/qa/qa.test.sh > '$S'/priv/base-qa.txt 2>&1; c=$?; echo "fb72dab whole qa.test.sh: exit $c, $(echo "$(date +%s.%N) - $s0" | bc) s, $(grep "qa scripts self-test" '$S'/priv/base-qa.txt)"') >> $S/logs/base-timing-gate.txt
$S/tools/gate.sh >> $S/logs/base-timing-gate.txt
(cd $S/clone && git checkout -q -- scripts/qa && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash -c 's0=$(date +%s.%N); bash scripts/qa/qa.test.sh > '$S'/priv/head-qa2.txt 2>&1; c=$?; echo "7783fb7 whole qa.test.sh, second run: exit $c, $(echo "$(date +%s.%N) - $s0" | bc) s, $(grep "qa scripts self-test" '$S'/priv/head-qa2.txt)"') >> $S/logs/base-timing-gate.txt
$S/tools/interrupt.sh TERM pid >> $S/logs/interrupts.txt 2>&1
$S/tools/interrupt.sh INT group >> $S/logs/interrupts.txt 2>&1
$S/tools/steady.sh
echo "after-mutants done $(date -u +%T)"
