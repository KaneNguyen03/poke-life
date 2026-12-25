#!/usr/bin/env bash
S=<S>
cd "$S/probe"
for t in group pid; do
  bash sigprobe.sh "sig-wait-$t" cleanup accept TERM $t 2 PROBE_DB=down
  bash sigprobe.sh "sig-work-cleanup-$t" cleanup accept TERM $t 'args=run' PROBE_RUN_SLOW=20
  bash sigprobe.sh "sig-work-backup-$t" backup accept TERM $t 'pg_dump' PROBE_DUMP_SLOW=20
  bash sigprobe.sh "sig-report-$t" cleanup hang TERM $t 1.5 PROBE_RUN_STATUS=1
done
