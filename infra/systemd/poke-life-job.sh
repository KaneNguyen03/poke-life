#!/usr/bin/env bash
set -euo pipefail

infra=$(cd "$(dirname "$0")/.." && pwd)
repo=$(dirname "$infra")

fail() {
  echo "poke-life-job: $*" >&2
  exit 1
}

[[ -s $infra/.current ]] || fail "infra/.current names no deployed tag, so there is no API to run the job with"
tag=$(<"$infra/.current")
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

case ${1-} in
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
  *) fail "usage: infra/systemd/poke-life-job.sh cleanup|reset" ;;
esac
