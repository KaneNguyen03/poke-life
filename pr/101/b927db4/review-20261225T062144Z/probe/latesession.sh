#!/usr/bin/env bash
# latesession.sh <label> <load|after-check|before> [script]
# Holds a psql connected to postgres; at the trigger it switches to poke and sleeps, as a late session would.
S=<S>
label=$1 when=$2 script=${3:-infra/restore.sh}
cd "$S/clone"
P="scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T db psql -U poke -qtA"
dump=$(ls "$S"/dumps/*.dump | tail -1)
out=$S/probe/live/$label; rm -rf "$out"; mkdir -p "$out"
mkfifo "$out/fifo"
scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T -e PGAPPNAME=qa_late db psql -U poke -d postgres -v ON_ERROR_STOP=0 <"$out/fifo" >"$out/session.out" 2>&1 &
holder=$!
exec 7>"$out/fifo"
printf "SET application_name = 'qa_late';\n" >&7
sleep 2
since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
if [[ $when == before ]]; then printf '\\c poke\nSELECT pg_sleep(40);\n' >&7; sleep 1; fi
before=$($P -d poke -c "SELECT (SELECT v FROM qa_state) || ' md5=' || left(md5(string_agg(o::text, ',' ORDER BY o.id)), 12) FROM orders o")
"$script" --force --database poke "$dump" >"$out/restore.out" 2>&1 &
r=$!
t0=$(date +%s.%N)
fired=
while kill -0 "$r" 2>/dev/null; do
  if [[ -z $fired ]]; then
    case $when in
      load) if grep -qaF -- '--exit-on-error' /proc/[0-9]*/cmdline 2>/dev/null; then sleep 1.5; printf '\\c poke\nSELECT pg_backend_pid();\nSELECT pg_sleep(40);\n' >&7; fired=$(date +%s.%N); fi ;;
      after-check) if grep -qaF 'RENAME TO "poke_before_' /proc/[0-9]*/cmdline 2>/dev/null; then printf '\\c poke\nSELECT pg_backend_pid();\nSELECT pg_sleep(40);\n' >&7; fired=$(date +%s.%N); fi ;;
    esac
  fi
  sleep 0.02
done
wait "$r"; st=$?
te=$(date +%s.%N)
sleep 2
for _ in $(seq 20); do $P -d postgres -c 'SELECT 1' >/dev/null 2>&1 && break; sleep 1; done
after=$($P -d poke -c "SELECT (SELECT v FROM qa_state) || ' md5=' || left(md5(string_agg(o::text, ',' ORDER BY o.id)), 12) FROM orders o")
dbs=$($P -d postgres -c "SELECT string_agg(regexp_replace(datname, '_before_[0-9]+$', '_before_<stamp>'), ' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'poke%'")
crash=$(scripts/docker.sh logs --since "$since" poke-life-rehearsal-db-1 2>&1 | grep -c -E 'exited with exit code|terminating any other active server')
printf '%s: session %s; exit=%s; run=%.1fs%s; load=%s\n' "$label" "$when" "$st" "$(awk "BEGIN{print $te-$t0}")" \
  "${fired:+; session opened $(awk "BEGIN{printf \"%.1f\", $fired-$t0}")s in}" "$(cut -d' ' -f1 /proc/loadavg)"
echo "  before: poke=[$before]"
echo "  after:  poke=[$after] dbs=[$dbs]; server crash lines: $crash"
sed "s#$S#<S>#g; s/^/  | /" "$out/restore.out" | grep -v 'the data poke held before' | cut -c1-260
scripts/docker.sh logs --since "$since" poke-life-rehearsal-db-1 2>&1 | grep -E 'exited with exit code|is being accessed|terminating|FATAL|ERROR' | sed 's/^/  db| /' | head -8
echo "  late session backend pid: $(grep -E '^[0-9]+$' "$out/session.out" | head -1)"
exec 7>&-
kill "$holder" 2>/dev/null; wait "$holder" 2>/dev/null
# back to the live state
$P -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'qa_late'" >/dev/null
for d in $($P -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'poke\_%'"); do $P -d postgres -c "DROP DATABASE \"$d\" WITH (FORCE)" >/dev/null; done
if [[ $($P -d poke -c 'SELECT v FROM qa_state') == dump ]]; then
  $P -d poke -c "UPDATE qa_state SET v = 'live'; UPDATE orders SET note = coalesce(note, '') || ' qa-live' WHERE number = (SELECT min(number) FROM orders)" >/dev/null
fi
