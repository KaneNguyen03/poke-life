#!/usr/bin/env bash
# driver.sh: runs queue lines "<label> <block> [extra]" in order, one at a time; stops at a line STOP
S=<scratch>; i=1
while :; do
  line=$(sed -n "${i}p" $S/probe/queue.txt)
  if [ -z "$line" ]; then /usr/bin/sleep 30; continue; fi
  [ "$line" = STOP ] && break
  read -r label block extra <<<"$line"
  echo "$(date -u +%FT%TZ) start $label" >> $S/logs/driver.log
  $S/probe/runone.sh "$label" "$block" $extra >> $S/logs/driver.log 2>&1
  i=$((i+1))
done
echo "$(date -u +%FT%TZ) driver end" >> $S/logs/driver.log
