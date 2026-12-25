#!/usr/bin/env bash
# faultrun.sh <label> <ref: head|main|cdbfd6da> <pattern> <nth> <kind: fail|empty|notice|two>
# A copy of infra/ whose scripts/docker.sh answers the nth call matching <pattern> with the fault, and passes
# every other call to the real scripts/docker.sh; then infra/restore.sh --force --database poke <dump> on the rehearsal.
S=<S>
label=$1 ref=$2 pattern=$3 nth=$4 kind=$5
P="$S/clone/scripts/docker.sh compose -p poke-life-rehearsal -f $S/clone/infra/compose.prod.yml exec -T db psql -U poke -qtA"
dump=$(ls "$S"/dumps/*.dump | tail -1)
d=$S/probe/fault/$label
rm -rf "$d"; mkdir -p "$d/infra" "$d/scripts"
cp "$S/clone/infra/compose.prod.yml" "$S/clone/infra/.current" "$d/infra/"
cp "$S/clone/infra/.env" "$d/infra/.env"
if [[ $ref == head ]]; then cp "$S/clone/infra/restore.sh" "$d/infra/restore.sh"; else git -C "$S/clone" show "$ref:infra/restore.sh" >"$d/infra/restore.sh"; fi
chmod +x "$d/infra/restore.sh"
cat >"$d/scripts/docker.sh" <<EOF
#!/usr/bin/env bash
if [[ "\$*" == *"$pattern"* ]]; then
  n=\$(( \$(cat "\$0.count" 2>/dev/null || echo 0) + 1 )); echo "\$n" >"\$0.count"
  if [[ \$n == $nth ]]; then
    case $kind in
      fail) echo 'psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: FATAL:  the database system is in recovery mode' >&2; exit 2 ;;
      empty) echo ''; exit 0 ;;
      notice) printf 'WARNING:  a notice before the number\n0\n'; exit 0 ;;
      two) printf '0\n0\n'; exit 0 ;;
    esac
  fi
fi
exec "$S/clone/scripts/docker.sh" "\$@"
EOF
chmod +x "$d/scripts/docker.sh"
sum() { $P -d poke -c "SELECT (SELECT v FROM qa_state) || ' md5=' || left(md5(string_agg(o::text, ',' ORDER BY o.id)), 12) FROM orders o"; }
dbs() { $P -d postgres -c "SELECT string_agg(regexp_replace(datname, '_before_[0-9]+$', '_before_<stamp>'), ' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'poke%'"; }
before=$(sum)
(cd "$d" && infra/restore.sh --force --database poke "$dump" >"$d/out" 2>&1); st=$?
after=$(sum); list=$(dbs)
hit=$(cat "$d/scripts/docker.sh.count" 2>/dev/null || echo 0)
last=$(grep -v '^\s*$' "$d/out" | tail -n 1 | sed -E "s#$S/dumps/[^ ]*#<dump>#g" | cut -c1-200)
trap_side=after; grep -q 'so nothing was written' "$d/out" && trap_side=before
grep -q 'restore: about to write' "$d/out" || trap_side=n/a
printf '%-34s exit=%s calls-matching=%s fault-hit=%s side=%s\n   before=[%s] after=[%s] dbs=[%s]\n   last: %s\n' "$label" "$st" "$hit" "$((hit >= nth))" "$trap_side" "$before" "$after" "$list" "$last"
# back to the live state
for x in $($P -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'poke\_%'"); do $P -d postgres -c "DROP DATABASE \"$x\" WITH (FORCE)" >/dev/null; done
if [[ $($P -d poke -c 'SELECT v FROM qa_state') == dump ]]; then
  $P -d poke -c "UPDATE qa_state SET v = 'live'; UPDATE orders SET note = coalesce(note, '') || ' qa-live' WHERE number = (SELECT min(number) FROM orders)" >/dev/null
fi
