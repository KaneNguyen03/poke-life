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
[[ $database =~ ^[a-z_][a-z0-9_]{0,62}$ ]] || fail "$database is not a database name of lower-case letters, digits and _"

infra=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$infra")
[[ -s $infra/.current ]] || fail "infra/.current names no deployed tag; deploy first, then restore"
tag=$(<"$infra/.current")
if [[ $tag == local-* ]]; then project=poke-life-rehearsal; else project=poke-life; fi

compose() {
  "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

sql() {
  local in=$1
  shift
  compose exec -T db psql -U poke -d "$in" -v ON_ERROR_STOP=1 -qtA -c "$@"
}

echo "restore: about to write $dump into database $database of compose project $project"

running=$(compose ps --status running --services)
if [[ $database == "$PRODUCTION_DATABASE" ]] && grep -qx api <<<"$running"; then
  fail "the API is running on $database; stop it first: scripts/docker.sh compose -p $project -f infra/compose.prod.yml stop api"
fi

exists=$(sql postgres "SELECT count(*) FROM pg_database WHERE datname = '$database'")
if [[ $exists == 1 ]]; then
  tables=$(sql "$database" "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')")
  if ((tables > 0)); then
    [[ -n $force ]] || fail "database $database holds $tables tables; pass --force to replace it"
    sql postgres "DROP DATABASE \"$database\" WITH (FORCE)"
    exists=0
  fi
fi
[[ $exists == 1 ]] || sql postgres "CREATE DATABASE \"$database\""
compose exec -T db pg_restore -U poke -d "$database" --no-owner --exit-on-error <"$dump"
echo "restore: database $database of compose project $project now holds $dump"
