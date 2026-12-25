#!/usr/bin/env bash
S=<S>
cd "$S/probe"
for ref in b927db42 dfefdef6; do
  export PROBE_REF=$ref
  echo "=================== $ref"
  bash sigprobe.sh "s-$ref-wait-TERMgroup" cleanup accept TERM group 2 PROBE_DB=down
  bash sigprobe.sh "s-$ref-wait-TERMpid" cleanup accept TERM pid 2 PROBE_DB=down PROBE_DB_DELAY=0
  bash sigprobe.sh "s-$ref-wait-HUPgroup" cleanup accept HUP group 2 PROBE_DB=down
  bash sigprobe.sh "s-$ref-work-TERMgroup" cleanup accept TERM group 'args=run' PROBE_RUN_SLOW=20
  bash sigprobe.sh "s-$ref-work-TERMpid" cleanup accept TERM pid 'args=run' PROBE_RUN_SLOW=10
  bash sigprobe.sh "s-$ref-work-HUPpid" cleanup accept HUP pid 'args=run' PROBE_RUN_SLOW=10
  bash sigprobe.sh "s-$ref-backup-TERMgroup" backup accept TERM group 'pg_dump' PROBE_DUMP_SLOW=20
  bash sigprobe.sh "s-$ref-backup-TERMpid" backup accept TERM pid 'pg_dump' PROBE_DUMP_SLOW=10
  PROBE_JOBCONTROL=1 bash sigprobe.sh "s-$ref-work-INTgroup" cleanup accept INT group 'args=run' PROBE_RUN_SLOW=20
  bash sigprobe.sh "s-$ref-report-TERMgroup" cleanup hang TERM group 1.5 PROBE_RUN_STATUS=1
  bash sigprobe.sh "s-$ref-report-TERMpid" cleanup hang TERM pid 1.5 PROBE_RUN_STATUS=1
done
