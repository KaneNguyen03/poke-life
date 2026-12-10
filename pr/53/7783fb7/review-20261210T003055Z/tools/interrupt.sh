#!/usr/bin/env bash
# interrupt.sh <signal> <group|pid>: start qa.test.sh in its own session, signal it while a guard folder exists, report leftovers
S=/tmp/tmp.RxHMPPvMfH; sig="$1"; how="$2"; c=$S/clone
$S/tools/gate.sh
before="$(ls -A $S/tmp | wc -l)"
(cd $c && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid exec setsid bash scripts/qa/qa.test.sh) > $S/priv/int-$sig-$how.out 2>&1 &
pid=$!
for i in $(seq 1 3000); do g="$(ls -d $S/tmp/tmp.*/guard.* 2>/dev/null | head -1)"; [ -n "$g" ] && break; sleep 0.1; done
seen="$(ls -A "$g" 2>/dev/null | tr '\n' ' ')"
if [ "$how" = group ]; then kill -s "$sig" -- "-$pid"; else kill -s "$sig" "$pid"; fi
wait "$pid"; code=$?
sleep 2
left="$(find $S/tmp -mindepth 1 | wc -l)"
procs=""; for p in /proc/[0-9]*; do tr '\0' ' ' < $p/cmdline 2>/dev/null | grep -qF "$S/tmp" && procs="$procs ${p#/proc/}"; done
echo "SIG$sig to the $how ($pid) while a guard folder held: ${seen:-nothing yet}; exit $code; entries left under the scratch TMPDIR: $left (before: $before); processes left:${procs:- none}"
