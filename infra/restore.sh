#!/usr/bin/env bash
set -euo pipefail

readonly USAGE='usage: infra/restore.sh [--force] [--database <name>] <dump file>'
readonly PRODUCTION_DATABASE=poke

fail() {
  echo "restore: $*" >&2
  exit 1
}

force=
database=poke_restore
while (($#)); do
  case $1 in
    --force)
      force=1
      shift
      ;;
    --database)
      (($# >= 2)) || fail "$USAGE"
      database=$2
      shift 2
      ;;
    -*) fail "$USAGE" ;;
    *) break ;;
  esac
done
(($# == 1)) || fail "$USAGE"
dump=$1
[[ -f $dump && -r $dump ]] || fail "cannot read $dump"
[[ $database =~ ^[a-z_][a-z0-9_]{0,40}$ ]] || fail "$database is not a database name of at most 41 lower-case letters, digits and _"

infra=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$infra")
[[ -s $infra/.current ]] || fail "infra/.current names no deployed tag; deploy first, then restore"
tag=$(<"$infra/.current")
if [[ $tag == local-* ]]; then project=poke-life-rehearsal; else project=poke-life; fi

detached=
compose() {
  local run=()
  [[ -z $detached ]] || run=(setsid --wait)
  "${run[@]}" "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

sql() {
  local in=$1
  shift
  compose exec -T -e PGOPTIONS="-c client_min_messages=warning" db psql -U poke -d "$in" -v ON_ERROR_STOP=1 -qtA -c "$@"
}

writing=
answer=
count_in() {
  if ! answer=$(sql "$1" "$2") || ! [[ $answer =~ ^[0-9]+$ ]]; then
    [[ -n $writing ]] ||
      fail "the database server did not answer, so nothing was written and $where is unchanged; run this again once it answers"
    fail "the database server did not answer"
  fi
}

exists() {
  count_in postgres "SELECT count(*) FROM pg_database WHERE datname = '$1'"
  ((answer == 1))
}

tables_in() {
  count_in "$1" "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')"
}

refuse_open_sessions() {
  count_in postgres "SELECT count(*) FROM pg_stat_activity WHERE datname = '$database' AND backend_type = 'client backend'"
  ((answer == 0)) ||
    fail "$answer session(s) are open on $database, and a rename with a session open is refused; end them first: scripts/docker.sh compose -p $project -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c \"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$database'\""
}

incoming=${database}_incoming
before=${database}_before_$(date -u +%Y%m%d%H%M%S)
where="database $database of compose project $project"

echo "restore: about to write $dump into $where"

running=$(compose ps --status running --services)
if [[ $database == "$PRODUCTION_DATABASE" ]] && grep -qx api <<<"$running"; then
  fail "the API is running on $database; stop it first: scripts/docker.sh compose -p $project -f infra/compose.prod.yml stop api"
fi

had_database=
if exists "$database"; then
  had_database=1
  tables_in "$database"
  ((answer == 0)) || [[ -n $force ]] || fail "database $database holds $answer tables; pass --force to replace it"
  refuse_open_sessions
fi
if exists "$incoming"; then
  [[ -n $force ]] ||
    fail "database $incoming is left from an earlier run; pass --force to replace it, or drop it: scripts/docker.sh compose -p $project -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c 'DROP DATABASE \"$incoming\" WITH (FORCE)'"
fi

report() {
  local status=$? probe=$database count left
  trap '' HUP INT TERM
  trap - EXIT
  detached=1
  [[ -z $had_database ]] || probe=$before
  if ! count=$(sql postgres "SELECT count(*) FROM pg_database WHERE datname = '$probe'" 2>/dev/null) ||
    ! left=$(sql postgres "SELECT count(*) FROM pg_database WHERE datname = '$incoming'" 2>/dev/null) ||
    ! [[ $count =~ ^[01]$ && $left =~ ^[01]$ ]] || [[ $count == 1 && $left == 1 && -n $had_database ]]; then
    echo "restore: cannot tell whether $where changed; list the databases: scripts/docker.sh compose -p $project -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c '\\l'" >&2
    exit 1
  fi
  if [[ $count == 1 && $left == 0 ]]; then
    [[ -z $had_database ]] ||
      echo "restore: the data $database held before is kept as $before; once the site checks out, drop it: scripts/docker.sh compose -p $project -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c 'DROP DATABASE \"$before\"'"
    echo "restore: $where now holds $dump"
    exit 0
  fi
  sql postgres "DROP DATABASE IF EXISTS \"$incoming\" WITH (FORCE)" >/dev/null 2>&1 ||
    echo "restore: the scratch database $incoming could not be dropped; drop it: scripts/docker.sh compose -p $project -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c 'DROP DATABASE \"$incoming\" WITH (FORCE)'" >&2
  echo "restore: $where is unchanged: it holds what it held before" >&2
  ((status != 0)) || status=1
  exit "$status"
}

writing=1
trap report EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

sql postgres "DROP DATABASE IF EXISTS \"$incoming\" WITH (FORCE)"
sql postgres "CREATE DATABASE \"$incoming\""
compose exec -T db pg_restore -U poke -d "$incoming" --no-owner --exit-on-error <"$dump"
tables_in "$incoming"
((answer > 0)) || fail "$dump holds no tables"
if [[ -n $had_database ]]; then
  refuse_open_sessions
  sql postgres "BEGIN; ALTER DATABASE \"$database\" RENAME TO \"$before\"; ALTER DATABASE \"$incoming\" RENAME TO \"$database\"; COMMIT;"
else
  sql postgres "ALTER DATABASE \"$incoming\" RENAME TO \"$database\""
fi
