#!/usr/bin/env bash
S=<scratch>; i=1
while :; do
  line=$(sed -n "${i}p" $S/probe/queue.txt)
  if [ -z "$line" ]; then /usr/bin/sleep 30; continue; fi
  [ "$line" = STOP ] && break
  read -r label block <<<"$line"
  echo "$(date -u +%FT%TZ) start $label" >> $S/logs/driver.log
  $S/probe/runone.sh "$label" "$block" >> $S/logs/driver.log 2>&1
  i=$((i+1))
done
echo "$(date -u +%FT%TZ) driver end" >> $S/logs/driver.log
