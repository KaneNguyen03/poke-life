#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob
umask 077

readonly DAILY=7
readonly WEEKLY=4

infra=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$infra")
backups=${POKE_BACKUP_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/poke-life/backups}
credentials=${POKE_R2_CREDENTIALS:-${XDG_CONFIG_HOME:-$HOME/.config}/poke-life/r2.env}

fail() {
  echo "backup: $*" >&2
  exit 1
}

[[ -s $infra/.current ]] || fail "infra/.current names no deployed tag, so there is no database to back up"
tag=$(<"$infra/.current")
if [[ $tag == local-* ]]; then project=poke-life-rehearsal; else project=poke-life; fi

compose() {
  "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

rotate() {
  local files=("$backups"/poke-????-??-??T??????Z.dump) days=() weeks=() i name day week keep
  for ((i = ${#files[@]} - 1; i >= 0; i--)); do
    name=${files[i]##*/}
    day=${name:5:10}
    week=$(date -u -d "$day" +%G-W%V)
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

copy_off_host() {
  local file=$1 key value endpoint='' bucket='' access_key='' secret_key=''
  [[ -r $credentials ]] || fail "wrote $file, but made no off-host copy: $credentials is missing"
  while IFS='=' read -r key value; do
    case $key in
      R2_ENDPOINT) endpoint=$value ;;
      R2_BUCKET) bucket=$value ;;
      R2_ACCESS_KEY_ID) access_key=$value ;;
      R2_SECRET_ACCESS_KEY) secret_key=$value ;;
    esac
  done <"$credentials"
  [[ $endpoint =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?$ ]] ||
    fail "wrote $file, but made no off-host copy: R2_ENDPOINT in $credentials is not https://<host>"
  [[ $bucket =~ ^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$ && $access_key =~ ^[A-Za-z0-9]+$ && $secret_key =~ ^[A-Za-z0-9]+$ ]] ||
    fail "wrote $file, but made no off-host copy: R2_BUCKET, R2_ACCESS_KEY_ID or R2_SECRET_ACCESS_KEY in $credentials is missing or malformed"
  curl --silent --show-error --fail --config - <<EOF ||
url = "$endpoint/$bucket/poke-life/${file##*/}"
upload-file = "$file"
user = "$access_key:$secret_key"
aws-sigv4 = "aws:amz:auto:s3"
header = "x-amz-content-sha256: $(sha256sum "$file" | cut -d ' ' -f 1)"
proto = "=https"
EOF
    fail "wrote $file, but the off-host copy failed"
  echo "backup: copied ${file##*/} off the host"
}

mkdir -p "$backups"
backups=$(cd "$backups" && pwd -P)
case $backups/ in
  "$(cd "$repo" && pwd -P)"/*) fail "$backups is inside the checkout; set POKE_BACKUP_DIR to a folder outside it" ;;
esac
chmod 700 "$backups"

file=$backups/poke-$(date -u +%Y-%m-%dT%H%M%SZ).dump
trap 'rm -f -- "$file.partial"' EXIT
compose exec -T db pg_dump -U poke -d poke --format=custom >"$file.partial"
mv -- "$file.partial" "$file"
echo "backup: wrote $file ($(stat -c %s "$file") bytes)"

rotate
copy_off_host "$file"
