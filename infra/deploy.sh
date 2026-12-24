#!/usr/bin/env bash
set -euo pipefail

readonly SECRETS=(JWT_SECRET POSTGRES_PASSWORD TUNNEL_TOKEN ANTHROPIC_API_KEY)

tag=${1:?usage: infra/deploy.sh <tag>}
infra=$(cd "$(dirname "$0")" && pwd)
repo=$(dirname "$infra")
current_file=$infra/.current

if [[ $tag == local-* ]]; then
  project=poke-life-rehearsal
  pull=never
else
  project=poke-life
  pull=missing
fi

compose() {
  "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

compose_detached() {
  setsid --wait "$repo/scripts/docker.sh" compose -p "$project" -f "$infra/compose.prod.yml" "$@"
}

fail() {
  echo "deploy: $*" >&2
  exit 1
}

refuse_published_secrets() {
  local environment name value trimmed status
  environment=$(compose config --environment 2>/dev/null) ||
    fail "compose cannot resolve the values of infra/.env, so nothing is deployed; to see why, run scripts/docker.sh compose -p $project -f infra/compose.prod.yml config --quiet in your own terminal, as its message can quote a value"
  for name in "${SECRETS[@]}"; do
    while IFS= read -r value; do
      [[ -n $value ]] || continue
      trimmed=${value#"${value%%[![:space:]]*}"}
      trimmed=${trimmed%"${trimmed##*[![:space:]]}"}
      status=0
      { printf '%s\n' "$value"; [[ -z $trimmed || $trimmed == "$value" ]] || printf '%s\n' "$trimmed"; } |
        git -C "$repo" grep -q -F -f - || status=$?
      case $status in
        0) fail "$name is a value published in a tracked file of this repository; generate a new one" ;;
        1) ;;
        *) fail "cannot search the tracked files of this repository for $name, so nothing is deployed" ;;
      esac
    done < <(printf '%s\n' "$environment" | sed -n "s/^$name=//p")
  done
}

restore_previous() {
  trap '' HUP INT TERM
  [[ -n $previous ]] || fail "$1, and infra/.current names no tag to restore"
  echo "deploy: $1; restoring $previous" >&2 || exec >/dev/null 2>&1
  API_TAG=$previous compose_detached up -d --pull "$pull" --wait --wait-timeout 120 api
  fail "$1; $previous is restored and infra/.current still reads $previous"
}

stopped_by() {
  case $1 in
    129) restore_previous "$tag was interrupted by SIGHUP" ;;
    130) restore_previous "$tag was interrupted by SIGINT" ;;
    143) restore_previous "$tag was interrupted by SIGTERM" ;;
  esac
  exit "$1"
}

exec 9<"$infra"
flock -n 9 || fail "another infra/deploy.sh runs in this checkout; wait until it ends, then run this one again"

refuse_published_secrets

previous=
[[ -f $current_file ]] && previous=$(<"$current_file")

trap 'restore_previous "$tag was interrupted by SIGHUP"' HUP
trap 'restore_previous "$tag was interrupted by SIGINT"' INT
trap 'restore_previous "$tag was interrupted by SIGTERM"' TERM

[[ $pull == never ]] || API_TAG=$tag compose pull api || stopped_by $?
compose up -d --pull "$pull" --wait db || stopped_by $?
API_TAG=$tag compose run --rm --no-deps --pull "$pull" api npx --no-install prisma migrate deploy || stopped_by $?

status=0
API_TAG=$tag compose up -d --pull "$pull" --wait --wait-timeout 120 api || status=$?
if ((status == 0)); then
  trap '' HUP INT TERM
  printf '%s\n' "$tag" >"$current_file"
  [[ $tag == local-* ]] || compose_detached up -d cloudflared
  echo "deploy: $tag is ready"
  exit 0
fi

case $status in
  129 | 130 | 143) stopped_by "$status" ;;
esac
restore_previous "$tag did not become ready"
