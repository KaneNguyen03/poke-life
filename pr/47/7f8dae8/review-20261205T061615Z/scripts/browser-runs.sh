#!/usr/bin/env bash
S=<scratch>; C=$S/clone; L=$S/logs/live
$S/waitload.sh >/dev/null
{ echo "L01 npm run db:reset at $(cd $C && git rev-parse HEAD)"; (cd $C && npm run db:reset 2>&1 | tail -3); echo "exit ${PIPESTATUS[0]}"; } > $L/L01-db-reset.txt
for script in live s1 departure sending customers pay; do
  $S/qa/servers.sh stop >/dev/null
  $S/qa/servers.sh start > $L/servers-$script.txt
  $S/waitload.sh >/dev/null
  (cd $S/qa && node $script.mjs) > $L/$script.txt 2>&1
  echo "$script: $(grep RESULT $L/$script.txt)"
done
$S/qa/servers.sh stop
