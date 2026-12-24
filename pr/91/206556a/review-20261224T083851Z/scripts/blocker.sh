#!/usr/bin/env bash
# usage: blocker.sh start|stop  -> a psql session named qa_blocker, connected to poke, sleeping 300 s
S=<scratch>
cd $S/clone || exit 2
case $1 in
  start)
    $S/bin/clean scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T -e PGAPPNAME=qa_blocker db \
      psql -U poke -d poke -qtA -c 'SELECT pg_sleep(300)' >/dev/null 2>&1 &
    echo $! > $S/out/blocker.pid
    for i in $(seq 1 50); do
      [[ $($S/bin/psql.sh postgres "SELECT count(*) FROM pg_stat_activity WHERE application_name = 'qa_blocker'") == 1 ]] && break
      sleep 0.2
    done
    echo "qa_blocker connected to poke: $($S/bin/psql.sh postgres "SELECT count(*) FROM pg_stat_activity WHERE application_name = 'qa_blocker' AND datname = 'poke'")"
    ;;
  stop)
    echo "terminated qa_blocker: $($S/bin/psql.sh postgres "SELECT count(*) FROM (SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'qa_blocker') t")"
    wait "$(<$S/out/blocker.pid)" 2>/dev/null
    ;;
esac
