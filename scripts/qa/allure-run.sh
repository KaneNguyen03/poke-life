#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"
fail() { echo "allure-run: $*" >&2; exit 1; }
[ -z "${GITHUB_ACTIONS:-}" ] || fail "run on codebox, never in GitHub Actions"
[ -r ~/.config/allure/poke-life.env ] || fail "missing readable ~/.config/allure/poke-life.env; nothing ran or uploaded"
[ -x ~/.config/allure/send-results.sh ] || fail "missing executable ~/.config/allure/send-results.sh; nothing ran or uploaded"
name="manual $(date -u +%FT%TZ)"
videos=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --name) [ "$#" -ge 2 ] || fail "--name needs a value"; name="$2"; shift 2 ;;
    --video) [ "$#" -ge 2 ] || fail "--video needs an absolute .webm or .mp4 path"; videos+=("$2"); shift 2 ;;
    *) fail "usage: scripts/qa/allure-run.sh [--name name] [--video /absolute/video.webm]..." ;;
  esac
done
for video in "${videos[@]}"; do
  case "$video" in /*.webm|/*.mp4) ;; *) fail "--video needs an absolute .webm or .mp4 path" ;; esac
  [ -f "$video" ] || fail "video is not a regular file: $video"
  [ "$(stat -c %s "$video")" -lt 104857600 ] || fail "video must be under 100 MiB: $video"
done
wait_for_host() {
  while :; do
    uptime
    awk '{exit !($1 <= 4)}' /proc/loadavg && return
    echo "allure-run: host busy; waiting for 1-minute load <= 4"
    sleep 20
  done
}
parent="${ALLURE_RUN_PARENT:-${TMPDIR:-/tmp}}"
case "$parent" in /?*) ;; *) fail "ALLURE_RUN_PARENT must be an absolute folder; nothing ran or uploaded" ;; esac
[ -d "$parent" ] || fail "no folder $parent for the results; nothing ran or uploaded"
real="$(cd -P "$parent" && pwd -P)"
case "$real/" in "$(cd -P "$root" && pwd -P)/"*) fail "results folder $real is inside the checkout; choose one outside it (ALLURE_RUN_PARENT); nothing ran or uploaded" ;; esac
run="$(mktemp -d "$real/poke-allure.XXXXXX")"
case "$run" in /?*) ;; *) fail "no absolute results folder; nothing ran or uploaded" ;; esac
merged="$run/merged"
mkdir "$merged"
echo "allure-run: results $run (outside the checkout; remove it by this exact path when done)"
trap 'npm run db:destroy' EXIT
wait_for_host
npm run db:reset
status=0
mkdir "$run/api"
wait_for_host
ALLURE_RESULTS_DIR="$run/api" npm exec -w @poke-life/api -- vitest run --project unit || status=1
for workspace in web domain contracts; do
  mkdir "$run/$workspace"
  wait_for_host
  ALLURE_RESULTS_DIR="$run/$workspace" npm test -w "@poke-life/$workspace" || status=1
done
mkdir "$run/integration"
wait_for_host
ALLURE_RESULTS_DIR="$run/integration" npm run test:int || status=1
node scripts/qa/allure/check-results.mjs "$run" api web domain contracts integration
for suite in api web domain contracts integration; do
  find "$run/$suite" -maxdepth 1 -type f -exec cp -t "$merged" -- {} +
done
[ "${#videos[@]}" -eq 0 ] || node scripts/qa/allure/video.mjs "$merged" "${videos[@]}"
node scripts/qa/allure/check-results.mjs "$merged"
(set -a; . ~/.config/allure/poke-life.env; set +a; ~/.config/allure/send-results.sh poke-life "$merged" "$name")
[ "$status" -eq 0 ] || fail "test failure; report uploaded with the real failures"
