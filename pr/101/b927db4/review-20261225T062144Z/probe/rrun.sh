#!/usr/bin/env bash
# rrun.sh <label> <phase> <kind> [script] : one driven restore, then the server log's crash lines, then back to the live state
S=<S>
cd "$S/clone"
P="scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T db psql -U poke -qtA"
since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
python3 -I "$S/probe/restore_driver.py" "$@"
sleep 2
echo "  server log since the start: $(scripts/docker.sh logs --since "$since" poke-life-rehearsal-db-1 2>&1 | grep -c -E 'exited with exit code|terminating any other active server') crash lines; processes of restore.sh left: $(pgrep -f "infra/restore" | wc -l)"
# back to the live state for the next run
for _ in 1 2 3 4 5 6 7 8 9 10; do $P -d postgres -c 'SELECT 1' >/dev/null 2>&1 && break; sleep 1; done
for d in $($P -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'poke\_%'"); do
  $P -d postgres -c "DROP DATABASE \"$d\" WITH (FORCE)" >/dev/null
done
if [[ $($P -d poke -c 'SELECT v FROM qa_state') == dump ]]; then
  $P -d poke -c "UPDATE qa_state SET v = 'live'; UPDATE orders SET note = coalesce(note, '') || ' qa-live' WHERE number = (SELECT min(number) FROM orders)" >/dev/null
fi
