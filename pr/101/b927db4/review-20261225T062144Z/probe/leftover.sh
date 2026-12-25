#!/usr/bin/env bash
S=<S>
cd "$S/clone"
P="scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T db psql -U poke -qtA"
dump=$(ls "$S"/dumps/*.dump | tail -1)
dbs() { $P -d postgres -c "SELECT string_agg(regexp_replace(datname, '_before_[0-9]+$', '_before_<stamp>'), ' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'poke%'"; }
echo "== 1. a leftover poke_scratch_incoming, restore into poke_scratch without --force"
$P -d postgres -c 'CREATE DATABASE "poke_scratch_incoming"' && $P -d poke_scratch_incoming -c 'CREATE TABLE left_behind (x int)'
echo "databases: $(dbs)"
infra/restore.sh --database poke_scratch "$dump" >"$S/probe/lo1.out" 2>&1; echo "exit=$?"
sed "s#$S#<S>#g; s/^/  | /" "$S/probe/lo1.out"
cmd=$(sed -n 's/.*or drop it: //p' "$S/probe/lo1.out")
echo "== 2. the command the refusal printed, pasted as is into bash"
bash -c "$cmd"; echo "exit=$?"
echo "databases: $(dbs)"
echo "== 3. a leftover poke_incoming holding a table, then step 5's command (--force --database poke)"
$P -d postgres -c 'CREATE DATABASE "poke_incoming"' && $P -d poke_incoming -c 'CREATE TABLE left_behind (x int)'
echo "databases: $(dbs)"
infra/restore.sh --force --database poke "$dump" >"$S/probe/lo3.out" 2>&1; echo "exit=$?"
sed "s#$S#<S>#g; s/^/  | /" "$S/probe/lo3.out" | cut -c1-200
echo "databases: $(dbs); poke: $($P -d poke -c 'SELECT v FROM qa_state')"
# back to the live state
for d in $($P -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'poke\_%'"); do $P -d postgres -c "DROP DATABASE \"$d\" WITH (FORCE)" >/dev/null; done
if [[ $($P -d poke -c 'SELECT v FROM qa_state') == dump ]]; then
  $P -d poke -c "UPDATE qa_state SET v = 'live'; UPDATE orders SET note = coalesce(note, '') || ' qa-live' WHERE number = (SELECT min(number) FROM orders)" >/dev/null
fi
echo "after cleanup: $(dbs)"
