#!/usr/bin/env bash
# usage: state.sh <label>  -> one line: poke's tables, row counts, orders checksum, and the databases
Q=<scratch>/bin/psql.sh
t=$($Q poke "SELECT count(*) FROM pg_tables WHERE schemaname='public'" 2>/dev/null)
if [[ -z $t ]]; then
  echo "$1: poke does not answer; databases: $($Q postgres "SELECT string_agg(datname, ' ' ORDER BY datname) FROM pg_database WHERE NOT datistemplate" 2>&1)"
  exit 0
fi
c() { $Q poke "SELECT count(*) FROM $1" 2>/dev/null || echo '-'; }
echo "$1: tables=$t orders=$(c orders) users=$(c users) products=$(c products) order_events=$(c order_events) ballast=$(c qa_ballast) orders_md5=$($Q poke "SELECT md5(string_agg(o::text, '|' ORDER BY o.id)) FROM orders o" | cut -c1-12) databases=[$($Q postgres "SELECT string_agg(datname, ' ' ORDER BY datname) FROM pg_database WHERE NOT datistemplate AND datname <> 'postgres'")]"
