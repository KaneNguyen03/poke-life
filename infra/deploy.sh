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

fail() {
  echo "deploy: $*" >&2
  exit 1
}

refuse_published_secrets() {
  local environment name value status
  environment=$(compose config --environment) ||
    fail "compose cannot resolve the values of infra/.env, so nothing is deployed"
  for name in "${SECRETS[@]}"; do
    while IFS= read -r value; do
      [[ -n $value ]] || continue
      status=0
      printf '%s\n' "$value" | git -C "$repo" grep -q -F -f - || status=$?
      case $status in
        0) fail "$name is a value published in a tracked file of this repository; generate a new one" ;;
        1) ;;
        *) fail "cannot search the tracked files of this repository for $name, so nothing is deployed" ;;
      esac
    done < <(printf '%s\n' "$environment" | sed -n "s/^$name=//p")
  done
}

refuse_published_secrets

previous=
[[ -f $current_file ]] && previous=$(<"$current_file")

[[ $pull == never ]] || API_TAG=$tag compose pull api
compose up -d --pull "$pull" --wait db
API_TAG=$tag compose run --rm --no-deps --pull "$pull" api npx --no-install prisma migrate deploy

if API_TAG=$tag compose up -d --pull "$pull" --wait --wait-timeout 120 api; then
  printf '%s\n' "$tag" >"$current_file"
  [[ $tag == local-* ]] || compose up -d cloudflared
  echo "deploy: $tag is ready"
  exit 0
fi

[[ -n $previous ]] || fail "$tag did not become ready, and infra/.current names no tag to restore"
echo "deploy: $tag did not become ready; restoring $previous" >&2
API_TAG=$previous compose up -d --pull "$pull" --wait --wait-timeout 120 api
fail "$tag did not become ready; $previous is restored and infra/.current still reads $previous"
