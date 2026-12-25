#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob
umask 077

readonly DAILY=7
readonly WEEKLY=4
readonly COPY_DEADLINE_SECONDS=1800

infra=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$infra")

fail() {
  echo "backup: $*" >&2
  exit 1
}

[[ -s $infra/.current ]] || fail "infra/.current names no deployed tag, so there is no database to back up"
tag=$(<"$infra/.current")
if [[ $tag == local-* ]]; then project=poke-life-rehearsal; else project=poke-life; fi
backups=${POKE_BACKUP_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/$project/backups}
credentials=${POKE_R2_CREDENTIALS:-${XDG_CONFIG_HOME:-$HOME/.config}/$project/r2.env}

compose() {
  "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

rotate() {
  local files=("$backups/$project"-????-??-??T??????Z.dump) days=() weeks=() i name day week keep
  for ((i = ${#files[@]} - 1; i >= 0; i--)); do
    name=${files[i]##*/}
    day=${name:${#project}+1:10}
    week=$(date -u -d "$day" +%G-W%V 2>/dev/null) || continue
    keep=
    if ((${#days[@]} < DAILY)) && [[ " ${days[*]} " != *" $day "* ]]; then
      days+=("$day")
      keep=1
    fi
    if ((${#weeks[@]} < WEEKLY)) && [[ " ${weeks[*]} " != *" $week "* ]]; then
      weeks+=("$week")
      keep=1
    fi
    [[ -n $keep ]] || rm -- "${files[i]}"
  done
}

wait_for_db() {
  local try
  for ((try = 1; try <= 36; try++)); do
    compose exec -T db pg_isready -U poke -q >/dev/null 2>&1 && return 0
    sleep 5
  done
  fail "the database did not answer for 3 minutes, so nothing is dumped"
}

copy_off_host() {
  local file=$1 key value endpoint='' bucket='' access_key='' secret_key='' deadline=$COPY_DEADLINE_SECONDS code
  [[ -r $credentials ]] || fail "wrote $file, but made no off-host copy: $credentials is missing"
  while IFS='=' read -r key value; do
    case $key in
      R2_ENDPOINT) endpoint=$value ;;
      R2_BUCKET) bucket=$value ;;
      R2_ACCESS_KEY_ID) access_key=$value ;;
      R2_SECRET_ACCESS_KEY) secret_key=$value ;;
      R2_COPY_DEADLINE_SECONDS) deadline=$value ;;
    esac
  done <"$credentials"
  [[ $endpoint =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?$ ]] ||
    fail "wrote $file, but made no off-host copy: R2_ENDPOINT in $credentials is not https://<host>"
  [[ $bucket =~ ^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$ && $access_key =~ ^[A-Za-z0-9]+$ && $secret_key =~ ^[A-Za-z0-9]+$ ]] ||
    fail "wrote $file, but made no off-host copy: R2_BUCKET, R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY in $credentials is missing or malformed"
  [[ $deadline =~ ^[1-9][0-9]*$ ]] ||
    fail "wrote $file, but made no off-host copy: R2_COPY_DEADLINE_SECONDS in $credentials is not a number of seconds"
  code=$(
    curl -q --silent --show-error --fail --config - <<EOF
url = "$endpoint/$bucket/$project/${file##*/}"
upload-file = "$file"
user = "$access_key:$secret_key"
aws-sigv4 = "aws:amz:auto:s3"
header = "x-amz-content-sha256: $(sha256sum "$file" | cut -d ' ' -f 1)"
proto = "=https"
connect-timeout = 30
max-time = $deadline
output = "/dev/null"
write-out = "%{http_code}"
EOF
  ) || fail "wrote $file, but the off-host copy failed or passed its deadline of $deadline s"
  [[ $code == 2?? ]] || fail "wrote $file, but made no off-host copy: the endpoint answered HTTP $code"
  echo "backup: copied ${file##*/} off the host"
}

mkdir -p "$backups"
backups=$(cd "$backups" && pwd -P)
case $backups/ in
  "$(cd "$repo" && pwd -P)"/*) fail "$backups is inside the checkout; set POKE_BACKUP_DIR to a folder outside it" ;;
esac
chmod 700 "$backups"

file=$backups/$project-$(date -u +%Y-%m-%dT%H%M%SZ).dump
trap 'rm -f -- "$file.partial"' EXIT
wait_for_db
compose exec -T db pg_dump -U poke -d poke --format=custom >"$file.partial"
mv -- "$file.partial" "$file"
echo "backup: wrote $file ($(stat -c %s "$file") bytes)"

rotate
copy_off_host "$file"
