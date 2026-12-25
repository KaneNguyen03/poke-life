#!/usr/bin/env bash
S=<S>
cd "$S/probe"
echo "== S1 as in round one: the first existence query fails once (head, then cdbfd6da)"
bash faultrun.sh S1-head head "FROM pg_database WHERE datname = 'poke'" 1 fail
bash faultrun.sh S1-cdbfd6da cdbfd6da "FROM pg_database WHERE datname = 'poke'" 1 fail
reads=(
  "exists-poke|FROM pg_database WHERE datname = 'poke'|1"
  "tables-poke|-d poke -v ON_ERROR_STOP=1 -qtA -c SELECT count(*) FROM pg_tables|1"
  "sessions-first|FROM pg_stat_activity|1"
  "exists-incoming|FROM pg_database WHERE datname = 'poke_incoming'|1"
  "tables-incoming-after-load|-d poke_incoming -v ON_ERROR_STOP=1 -qtA -c SELECT count(*) FROM pg_tables|1"
  "sessions-before-swap|FROM pg_stat_activity|2"
  "report-probe-before|FROM pg_database WHERE datname = 'poke_before_|1"
  "report-probe-incoming|FROM pg_database WHERE datname = 'poke_incoming'|2"
)
for r in "${reads[@]}"; do
  IFS='|' read -r name pattern nth <<<"$r"
  for kind in fail empty notice two; do
    echo "load $(cut -d' ' -f1 /proc/loadavg)" >/dev/null
    bash faultrun.sh "$name-$kind" head "$pattern" "$nth" "$kind"
  done
done
echo done
