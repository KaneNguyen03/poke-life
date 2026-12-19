#!/usr/bin/env bash
# batch.sh: every item-2 scenario at main, then at the head, each after the load gate
set -u
c=<scratch>/clone
gate() { local s=$(date +%s) l; until l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN{exit !(l<=6)}' || { [ $(( $(date +%s) - s )) -ge 480 ] && awk -v l="$l" 'BEGIN{exit !(l<8)}'; }; do sleep 10; done; echo "(load $(cut -d' ' -f1-3 /proc/loadavg), waited $(( $(date +%s) - s )) s)"; }
for ref in 905cfc5f061527271e5f88e17a257bb3b2a5b44b 5ef069d05b97243fc94e36461afec8f03f16bd83; do
  git -C "$c" checkout -q "$ref" || exit 9
  for sc in S0-clean S1-content S1b-content+stat S2-stat-only S2b-apply-R S3a-touch-r S3b-touch-r-notrustctime S4-unmerged S5-deleted S6-untracked S7-from-worktree S8-lock-clean S8b-lock-stat; do
    gate; <scratch>/scripts/exp2.sh "$sc"
  done
done
echo BATCH-DONE
