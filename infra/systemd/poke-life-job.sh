#!/usr/bin/env bash
set -euo pipefail

readonly REPORT_SECONDS=5

infra=$(cd "$(dirname "$0")/.." && pwd)
repo=$(dirname "$infra")

fail() {
  echo "poke-life-job: $*" >&2
  exit 1
}

job=${1-}
case $job in
  backup | cleanup | reset) ;;
  *) fail "usage: infra/systemd/poke-life-job.sh backup|cleanup|reset" ;;
esac

tag=
[[ -s $infra/.current ]] && tag=$(<"$infra/.current")
if [[ $tag == local-* ]]; then project=poke-life-rehearsal; else project=poke-life; fi

compose() {
  API_TAG=$tag "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

wait_for_db() {
  local try
  for ((try = 1; try <= 36; try++)); do
    compose exec -T db pg_isready -U poke -q >/dev/null 2>&1 && return 0
    sleep 5
  done
  fail "the database did not answer for 3 minutes, so the job did not run"
}

run() {
  [[ -n $tag || $job == backup ]] || fail "infra/.current names no deployed tag, so there is no API to run the job with"
  case $job in
    backup) "$infra/backup.sh" ;;
    cleanup)
      wait_for_db
      compose run --rm --no-deps api node dist/modules/demo/cleanup.command.js
      ;;
    reset)
      wait_for_db
      environment=$(compose config --environment 2>/dev/null) ||
        fail "compose cannot resolve the values of infra/.env"
      admin_email=$(printf '%s\n' "$environment" | sed -n 's/^ADMIN_EMAIL=//p')
      [[ -n $admin_email ]] || fail "infra/.env sets no ADMIN_EMAIL"
      ADMIN_EMAIL=$admin_email ADMIN_PASSWORD=${ADMIN_PASSWORD:-$(openssl rand -hex 32)} SEED_PROFILE=prod \
        compose run --rm --no-deps -e SEED_PROFILE -e ADMIN_EMAIL -e ADMIN_PASSWORD ${SEED_NOW:+-e SEED_NOW} \
        api node --conditions=@poke-life/source --disable-warning=DEP0205 \
        --import @swc-node/register/esm-register prisma/seed.ts
      ;;
  esac
}

own_line() {
  local line
  line=$(tail -n 1 "$1" | LC_ALL=C tr -cd '\040-\176')
  [[ $line == "poke-life-job: "* || $line == "backup: "* ]] || return 0
  sed -E 's#(^|[[:space:]=(])/([^[:space:]]*/)?([^/[:space:]]+)#\1\3#g; s#\\#\\\\#g; s#"#\\"#g' <<<"$line"
}

report() {
  local status=$1 last=$2 dsn re scheme key host port prefix id event_id now body content code sent=0
  dsn=$(API_TAG=${tag:-unset} "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" \
    config --environment 2>/dev/null | sed -n 's/^SENTRY_DSN=//p' | tail -n 1) || return 0
  [[ -n $dsn ]] || return 0
  re='^(https?)://([A-Za-z0-9_-]+)@(\[::1\]|[A-Za-z0-9.-]+)(:[0-9]{1,5})?((/[A-Za-z0-9._~-]+)*)/([0-9]+)$'
  if ! [[ $dsn =~ $re ]]; then
    echo "poke-life-job: SENTRY_DSN in infra/.env is not a DSN, so this failure was not reported" >&2
    return 0
  fi
  scheme=${BASH_REMATCH[1]} key=${BASH_REMATCH[2]} host=${BASH_REMATCH[3]} port=${BASH_REMATCH[4]}
  prefix=${BASH_REMATCH[5]} id=${BASH_REMATCH[7]}
  if [[ $scheme == http && $host != 127.0.0.1 && $host != localhost && $host != '[::1]' ]]; then
    echo "poke-life-job: SENTRY_DSN in infra/.env is not a DSN, so this failure was not reported" >&2
    return 0
  fi
  event_id=$(openssl rand -hex 16)
  now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  content=$(
    printf '{"event_id":"%s","sent_at":"%s"}\n{"type":"event"}\n' "$event_id" "$now"
    printf '{"event_id":"%s","timestamp":"%s","platform":"other","level":"error","logger":"poke-life-job",' "$event_id" "$now"
    printf '"message":{"formatted":"%s failed with exit status %s"},' "$job" "$status"
    printf '"tags":{"job":"%s","exit_status":"%s","project":"%s"}' "$job" "$status" "$project"
    [[ -z $last ]] || printf ',"extra":{"last_line":"%s"}' "$last"
    printf '}'
  )
  content+=$'\n'
  if ! body=$(mktemp 2>/dev/null); then
    echo "poke-life-job: the report of this failure was not sent, as no temporary file could be made" >&2
    return 0
  fi
  if ! printf '%s' "$content" 2>/dev/null >"$body" || [[ $(wc -c <"$body") != "${#content}" ]]; then
    rm -f -- "$body"
    echo "poke-life-job: the report of this failure was not sent, as its temporary file could not be written" >&2
    return 0
  fi
  code=$(
    curl -q --silent --config - <<EOF
url = "$scheme://$host$port$prefix/api/$id/envelope/"
proto = "=$scheme"
header = "content-type: application/x-sentry-envelope"
header = "x-sentry-auth: Sentry sentry_version=7, sentry_key=$key, sentry_client=poke-life-job/2.0.0"
data-binary = "@$body"
max-time = $REPORT_SECONDS
output = "/dev/null"
write-out = "%{http_code}"
EOF
  ) || sent=$?
  rm -f -- "$body"
  if ((sent != 0)); then
    echo "poke-life-job: the report of this failure did not reach Sentry (curl exit $sent)" >&2
  elif [[ $code == 2?? ]]; then
    echo "poke-life-job: sent a report of this failure to Sentry" >&2
  else
    echo "poke-life-job: Sentry did not take the report of this failure (HTTP $code)" >&2
  fi
}

finish() {
  local status=$1
  set +e
  ((status == 0)) || report "$status" "$([[ -z $log || -n $log_lost ]] || own_line "$log")"
  [[ -z $log ]] || rm -f -- "$log"
  exit "$status"
}

log=$(mktemp 2>/dev/null) || log=
log_lost=
trap 'finish $?' EXIT
trap 'exit 129' HUP
trap 'exit 143' TERM
if [[ -n $log ]]; then
  set +e
  { (set -e; run) 2>&1 1>&3 3>&- | tee "$log" >&2 2>/dev/null 3>&-; } 3>&1
  statuses=("${PIPESTATUS[@]}")
  set -e
  ((statuses[1] == 0)) || log_lost=1
  exit "${statuses[0]}"
fi
run
