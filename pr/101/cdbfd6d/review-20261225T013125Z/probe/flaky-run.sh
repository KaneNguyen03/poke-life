#!/usr/bin/env bash
S=<S>
P="$S/clone/scripts/docker.sh compose -p poke-life-rehearsal -f $S/clone/infra/compose.prod.yml exec -T db psql -U poke -qtA"
dump=$(ls "$S"/dumps/*.dump | tail -1)
for ref in head main; do
  d=$S/probe/flaky-$ref
  bash "$S/probe/flaky-checkout.sh" "$d" "$ref"
  before=$($P -d poke -c "SELECT (SELECT v FROM qa_state) || ' md5=' || left(md5(string_agg(o::text, ',' ORDER BY o.id)), 12) FROM orders o")
  (cd "$d" && infra/restore.sh --force --database poke "$dump" >"$d/out" 2>&1); st=$?
  after=$($P -d poke -c "SELECT (SELECT v FROM qa_state) || ' md5=' || left(md5(string_agg(o::text, ',' ORDER BY o.id)), 12) FROM orders o")
  dbs=$($P -d postgres -c "SELECT string_agg(regexp_replace(datname, '_before_[0-9]+$', '_before_<stamp>'), ' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'poke%'")
  echo "== $ref: the first 'does poke exist' query fails once, then every call works; exit=$st"
  echo "  before: poke=[$before]"
  echo "  after:  poke=[$after] dbs=[$dbs]"
  sed "s#$S#<S>#g; s/^/  | /" "$d/out" | cut -c1-220
  for x in $($P -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'poke\_%'"); do $P -d postgres -c "DROP DATABASE \"$x\" WITH (FORCE)" >/dev/null; done
  if [[ $($P -d poke -c 'SELECT v FROM qa_state') == dump ]]; then
    $P -d poke -c "UPDATE qa_state SET v = 'live'; UPDATE orders SET note = coalesce(note, '') || ' qa-live' WHERE number = (SELECT min(number) FROM orders)" >/dev/null
  fi
  rm -rf "$d"
done
