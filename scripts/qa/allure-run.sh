#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"
fail() { echo "allure-run: $*" >&2; exit 1; }
[ -z "${GITHUB_ACTIONS:-}" ] || fail "run on codebox, never in GitHub Actions"
[ -r ~/.config/allure/poke-life.env ] || fail "missing readable ~/.config/allure/poke-life.env; nothing ran or uploaded"
[ -x ~/.config/allure/send-results.sh ] || fail "missing executable ~/.config/allure/send-results.sh; nothing ran or uploaded"
usage="usage: scripts/qa/allure-run.sh [--selftest] [--pr number] [--name name] [--feature feature --video /absolute/video.webm...]..."
name=""
pr=""
project=poke-life
feature=""
pending=0
features=()
videos=()
total=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --name) [ "$#" -ge 2 ] && [ -n "$2" ] || fail "--name needs a value"; name="$2"; shift 2 ;;
    --pr) [ "$#" -ge 2 ] && [[ "$2" =~ ^[1-9][0-9]*$ ]] || fail "--pr needs a pull request number"; pr="$2"; shift 2 ;;
    --selftest) project=poke-life-selftest; shift ;;
    --feature) [ "$#" -ge 2 ] && [ -n "$2" ] || fail "--feature needs a value"; feature="$2"; pending=1; shift 2 ;;
    --video)
      [ "$#" -ge 2 ] || fail "--video needs an absolute .webm or .mp4 path"
      [ -n "$feature" ] || fail "--video needs a --feature before it, naming the feature its recording belongs to; nothing ran or uploaded"
      features+=("$feature"); videos+=("$2"); pending=0; shift 2 ;;
    *) fail "$usage" ;;
  esac
done
[[ "$name" != *[[:cntrl:]\"\\*?[]* ]] || fail "--name may not hold a double quote, a backslash, *, ?, [ or a control character; nothing ran or uploaded"
sha="$(git rev-parse HEAD)" || fail "cannot read this checkout's commit; nothing ran or uploaded"
on_main=0
if [ "$project" = poke-life ]; then
  real_only="poke-life takes only runs of a clean checkout of main (after the merge); use --selftest for any other run; nothing ran or uploaded"
  git fetch -q origin +refs/heads/main:refs/remotes/origin/main || fail "cannot fetch origin main to check this checkout (check the network and the credentials for origin): $real_only"
  git merge-base --is-ancestor HEAD refs/remotes/origin/main || fail "HEAD ${sha:0:7} is not on origin/main: $real_only"
  [ -z "$(git status --porcelain --untracked-files=all)" ] || fail "this checkout has uncommitted changes: $real_only"
  on_main=1
elif git merge-base --is-ancestor HEAD refs/remotes/origin/main 2>/dev/null; then
  on_main=1
fi
[ -n "$name" ] || name="poke-life${pr:+#$pr} @${sha:0:7}"
[ "$pending" = 0 ] || fail "--feature \"$feature\" has no --video after it; nothing ran or uploaded"
[ "${#features[@]}" -eq 0 ] || node scripts/qa/allure/features.mjs packages/config/allure/index.js "${features[@]}" || fail "nothing ran or uploaded"
for video in "${videos[@]}"; do
  case "$video" in /*.webm|/*.mp4) ;; *) fail "--video needs an absolute .webm or .mp4 path: $video" ;; esac
  case "${video##*/}" in .webm|.mp4) fail "--video needs a file name before the extension: $video" ;; esac
  [ -f "$video" ] || fail "video is not a regular file: $video"
  [ "$(stat -L -c %s -- "$video")" -lt 104857600 ] || fail "video must be under 100 MiB: $video"
  total=$((total + $(stat -L -c %s -- "$video")))
done
[ "$total" -lt 146800640 ] || fail "the videos together must be under 140 MiB, to leave room for the results under the 150 MiB upload cap; nothing ran or uploaded"

refuse_db() {
  cat >&2 <<EOF
allure-run: $1
allure-run: this command resets this checkout's database and then removes it, so it runs only where
  this checkout has no database: no container in any state and no volume. Nothing ran or uploaded.
  Run it in a scratch clone instead:
    scripts/qa/scratch.sh new "\$(git rev-parse HEAD)"
  then npm ci in the clone it prints, and run this command there.
  Or, here: npm run db:destroy erases this checkout's database, so stop npm run dev first, and use
  it only when you do not need that data.
EOF
  exit 1
}
for var in DATABASE_URL POKE_DB_PROJECT POKE_DB_VOLUME POKE_DB_NAME; do
  [ -z "${!var+set}" ] || refuse_db "$var is exported; unset it, so the run uses only a database it creates"
done
db_check() {
  local project listed
  project="$(node scripts/dev-env.mjs --get POKE_DB_PROJECT)" || refuse_db "cannot read this checkout's database project"
  listed="$(scripts/docker.sh ps -a --filter "label=com.docker.compose.project=$project" --format '{{.Names}}')" || refuse_db "cannot list this checkout's containers"
  [ -z "$listed" ] || refuse_db "this checkout's database container exists: $(echo $listed)"
  listed="$(scripts/docker.sh volume ls --filter "label=com.docker.compose.project=$project" --format '{{.Name}}')" || refuse_db "cannot list this checkout's volumes"
  [ -z "$listed" ] || refuse_db "this checkout's database volume exists: $(echo $listed)"
}
db_check

child=""
tailer=""
armed=0
started=0
run=""
stop_children() {
  if [ -n "$child" ]; then
    kill -TERM -- "-$child" 2>/dev/null || kill -TERM "$child" 2>/dev/null || true
    local i
    for i in $(seq 1 100); do
      kill -0 "$child" 2>/dev/null || break
      sleep 0.1
    done
    kill -KILL -- "-$child" 2>/dev/null || true
    wait "$child" 2>/dev/null || true
    child=""
  fi
  if [ -n "$tailer" ]; then
    kill "$tailer" 2>/dev/null || true
    wait "$tailer" 2>/dev/null || true
    tailer=""
  fi
}
destroy() {
  trap '' INT TERM HUP
  armed=0
  setsid npm run db:destroy < /dev/null || { echo "allure-run: npm run db:destroy failed; remove this checkout's database with it before the next run" >&2; return 1; }
}
cleanup() {
  local code=$?
  trap '' INT TERM HUP
  stop_children
  if [ "$armed" = 1 ]; then destroy || code=1; fi
  if [ "$started" = 0 ] && [ -n "$run" ]; then rm -rf -- "$run"; fi
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
nap() { sleep "$1" & child=$!; wait "$child"; child=""; }
run_child() {
  local log="$1" code=0
  shift
  : > "$log"
  setsid "$@" < /dev/null > "$log" 2>&1 &
  child=$!
  tail -n +1 -s 0.2 -f --pid="$child" "$log" &
  tailer=$!
  wait "$child" || code=$?
  wait "$tailer" || true
  child=""
  tailer=""
  return "$code"
}
wait_for_host() {
  local load one
  while :; do
    load="$(LC_ALL=C uptime)"
    echo "$load"
    one="$(printf '%s\n' "$load" | sed -nE 's/.*load averages?: *([0-9]+([.][0-9]+)?).*/\1/p')"
    [ -n "$one" ] || fail "cannot read the 1-minute load from uptime"
    [ "$(awk -v one="$one" 'BEGIN { print (one <= 4) ? "ok" : "busy" }')" != ok ] || return 0
    echo "allure-run: host busy; waiting for 1-minute load <= 4"
    nap 20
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
recordings=()
total=0
for i in "${!videos[@]}"; do
  mkdir -p "$run/videos/$i"
  copy="$run/videos/$i/${videos[$i]##*/}"
  cp -p -- "${videos[$i]}" "$copy"
  size="$(stat -L -c %s -- "$copy")"
  [ "$size" -lt 104857600 ] || fail "video must be under 100 MiB: ${videos[$i]}; nothing ran or uploaded"
  total=$((total + size))
  recordings+=("${features[$i]}" "$copy")
done
[ "$total" -lt 146800640 ] || fail "the videos together must be under 140 MiB, to leave room for the results under the 150 MiB upload cap; nothing ran or uploaded"

wait_for_host
db_check
echo "allure-run: results $run (outside the checkout; remove it by this exact path when done)"
started=1
armed=1
began="$(node -e 'process.stdout.write(String(Date.now()))')"
run_child "$run/db-reset.log" npm run db:reset || fail "npm run db:reset failed (output above); nothing uploaded"
suites=(api web domain contracts integration)
failed=()
run_suite() {
  local suite="$1" code=0
  shift
  mkdir "$run/$suite"
  wait_for_host
  echo "allure-run: suite $suite"
  run_child "$run/$suite.log" env "ALLURE_RESULTS_DIR=$run/$suite" "$@" || code=$?
  if [ "$code" -ne 0 ]; then
    failed+=("$suite (exit $code)")
    node scripts/qa/allure/suite-status.mjs "$run/$suite" "$suite" "$code" "$run/$suite.log"
  fi
}
run_suite api npm exec -w @poke-life/api -- vitest run --project unit
for workspace in web domain contracts; do
  run_suite "$workspace" npm test -w "@poke-life/$workspace"
done
run_suite integration npm run test:int
node scripts/qa/allure/check-results.mjs "$run" "${suites[@]}"
expected=0
for suite in "${suites[@]}"; do
  expected=$((expected + $(find "$run/$suite" -maxdepth 1 -type f | wc -l)))
  find "$run/$suite" -maxdepth 1 -type f -exec cp -t "$merged" -- {} +
done
got="$(find "$merged" -maxdepth 1 -type f | wc -l)"
[ "$got" -eq "$expected" ] || fail "the merged folder holds $got files but the suites wrote $expected: a file name is in two suites; nothing uploaded"
[ "${#recordings[@]}" -eq 0 ] || node scripts/qa/allure/video.mjs "$merged" "$began" "${recordings[@]}"
dirty=no
[ -z "$(git status --porcelain --untracked-files=all)" ] || dirty=yes
branch="$(git branch --show-current)"
[ "$on_main" = 0 ] || branch=main
[ -n "$branch" ] || branch="detached at ${sha:0:7}"
printf 'commit=%s\nbranch=%s\npull_request=%s\ndirty=%s\n' "$sha" "$branch" "$pr" "$dirty" > "$merged/environment.properties"
node scripts/qa/allure/check-results.mjs "$merged"
if [ -n "$pr" ]; then from="https://github.com/KaneNguyen03/poke-life/pull/$pr"; else from="https://github.com/KaneNguyen03/poke-life/commit/$sha"; fi
out="$run/upload.txt"
(umask 077 && : > "$out")
sent=0
(
  set +x
  set +eu -a
  . ~/.config/allure/poke-life.env > /dev/null 2>&1
  set -eu +a
  for var in ALLURE_USER ALLURE_PASS $(grep -oE '[$][{]ALLURE_[A-Z_]+:[?][}]|[[] -n "[$][{]ALLURE_[A-Z_]+:-[}]" []] [|][|] fail' ~/.config/allure/send-results.sh | grep -oE 'ALLURE_[A-Z_]+'); do
    [ -n "${!var:-}" ] || { echo "allure-run: ~/.config/allure/poke-life.env sets no $var; nothing uploaded" >&3; exit 100; }
  done
  export ALLURE_EXECUTION_FROM="$from"
  exec ~/.config/allure/send-results.sh "$project" "$merged" "$name" 3>&-
) 3>&2 >> "$out" 2>&1 || sent=$?
destroy || exit 1
summary="these suites' test commands exited non-zero: ${failed[*]:-none}"
[ "${#failed[@]}" -eq 0 ] || summary="${summary//) /), }"
if [ "$sent" -eq 0 ]; then
  number="$(sed -nE "s#.*/projects/$project/reports/([0-9]+)(/.*)?\$#\1#p" "$out" | tail -n 1)"
  [ -z "$number" ] || echo "$project report $number"
fi
if [ "$sent" -ne 0 ]; then
  [ "$sent" -ne 100 ] || fail "nothing uploaded: a variable the sender needs is not set (above); $summary"
  step="$(sed -nE 's/^send-results: failed step=([a-z]+).*/\1/p' "$out" | tail -n 1)"
  why="the upload failed (sender exit $sent${step:+, step $step})"
  [ "$sent" -ne 4 ] || why="project $project does not exist on the server; nothing was sent (sender exit 4)"
  fail "$why: its output is in $out, which is private; $summary"
fi
[ "${#failed[@]}" -eq 0 ] || fail "uploaded; $summary; the sender's output, with the report link, is in $out, which is private"
echo "allure-run: every suite passed and the report was uploaded; the sender's output, with the report link, is in $out, which is private"
