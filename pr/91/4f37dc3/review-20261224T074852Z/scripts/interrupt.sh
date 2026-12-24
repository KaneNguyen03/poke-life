#!/usr/bin/env bash
# usage: interrupt.sh <out file> <when: seconds | sql:<pattern in pg_stat_activity.query>> <second signal after s or ''> -- restore args...
# Runs infra/restore.sh in its own process group, sends SIGINT to the group at <when>, optionally a
# second SIGINT <second> seconds later, waits for it, and prints its exit code.
S=<scratch>
out=$1 when=$2 second=$3
shift 4
cd $S/clone || exit 2
rm -f $S/out/rpid
setsid bash -c 'echo $$ > "$0"; exec "$@"' $S/out/rpid $S/bin/clean infra/restore.sh "$@" >"$out" 2>&1 &
bg=$!
for i in $(seq 1 100); do [[ -s $S/out/rpid ]] && break; sleep 0.05; done
pg=$(<$S/out/rpid)
if [[ $when == sql:* ]]; then
  pattern=${when#sql:}
  for i in $(seq 1 600); do
    n=$($S/bin/psql.sh postgres "SELECT count(*) FROM pg_stat_activity WHERE query LIKE '$pattern' AND pid <> pg_backend_pid()" 2>/dev/null)
    [[ $n -ge 1 ]] && break
    sleep 0.2
  done
  echo "seen '$pattern' in pg_stat_activity: $n"
else
  sleep "$when"
fi
echo "SIGINT to the group at $(date -u +%T.%N | cut -c1-12)"
kill -INT -- -"$pg"
if [[ -n $second ]]; then
  sleep "$second"
  kill -INT -- -"$pg" 2>/dev/null && echo "second SIGINT at $(date -u +%T.%N | cut -c1-12)" || echo "second SIGINT: the group had already ended"
fi
wait "$bg"; echo "restore exit=$?"
echo "restore's group ended at $(date -u +%T.%N | cut -c1-12)"
