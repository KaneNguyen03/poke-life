#!/usr/bin/env bash
# rebuild-run-logs.sh [--dry-run] (--all | <review folder> ...)
#
# Fills the run logs that a review folder of qa-logs (pr/<n>/<sha7>/review-<UTC>) holds as files of
# 0 bytes: archive-review.sh before f57034a8 saved an empty file when gh printed no log. --all takes
# every review folder that holds one. Each empty run-<id>.log is asked of GitHub once, and is:
#   filled            GitHub serves its log zip and the zip holds files: the log, read and masked
#                     as archive-review.sh reads it today (run-log.sh);
#   expired           its log zip answers HTTP 410: GitHub no longer has it, and it stays empty;
#   never had a log   its log zip holds no file (a skipped run, a run whose jobs never started): it
#                     stays empty, which is right;
#   withheld          save-log.sh's secret scan refuses it: it stays empty;
#   failed            anything else (the run is not in GitHub's list of runs on the reviewed
#                     commit, is not completed, was re-run after the folder was saved, or its log
#                     cannot be read), with why: it stays empty and the next rebuild asks again.
# A folder's filled logs and its record, pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC of this run>.md
# (one line per run asked, and where the bytes came from), go to qa-logs in one commit through
# save-log.sh with QA_LOGS_FILL, which scans them as any log and changes no other file. A run
# recorded as expired, never had a log or withheld is never asked again; a folder with nothing left
# to ask is left as it is and said so. A folder whose runs all failed is not saved.
# Requests go one at a time, at least 1 s apart, signed in through gh. The account's allowance is
# read (GET /rate_limit) before the first request and after every 20, and from a response's
# x-ratelimit-* headers; the run pauses until the reset rather than take it to 2000 or fewer. A 403
# or 429 that names a rate limit waits once (retry-after seconds; else until x-ratelimit-reset when
# x-ratelimit-remaining is 0; else 60 s) and asks again once; a second refusal, or three failed
# requests in a row, stops the run. The folder being read when it stops is not saved.
# --dry-run asks GitHub and reports, and saves nothing. QA_LOGS_REMOTE points the reads of qa-logs
# and the saves at another repository, as for save-log.sh. Exit 0 when nothing failed, else 1;
# 2 for a wrong call.
# Self-test: scripts/qa/qa.test.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/run-log.sh"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
floor=2000
usage() { echo "usage: rebuild-run-logs.sh [--dry-run] (--all | pr/<n>/<sha7>/review-<UTC> ...)" >&2; exit 2; }
dry=0 all=0 folders=()
for a in "$@"; do
  case "$a" in
    --dry-run) dry=1 ;;
    --all) all=1 ;;
    -*) usage ;;
    *) [[ "$a" =~ ^pr/[0-9]+/[0-9a-f]{7}/review-[0-9TZ]+$ ]] || { echo "rebuild-run-logs: '$a' is not a review folder (pr/<n>/<sha7>/review-<UTC>)" >&2; exit 2; }
       folders+=("$a") ;;
  esac
done
{ [ "$all" = 1 ] && [ "${#folders[@]}" = 0 ]; } || { [ "$all" = 0 ] && [ "${#folders[@]}" -gt 0 ]; } || usage
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/r"
q() { git -C "$work/q.git" "$@"; }
if ! GIT_TERMINAL_PROMPT=0 git -c core.hooksPath=/dev/null clone -q --bare --single-branch --branch qa-logs -- "${QA_LOGS_REMOTE:-https://github.com/$repo.git}" "$work/q.git" 2> "$work/clone.err"; then
  echo "rebuild-run-logs: qa-logs could not be read; nothing was asked or saved" >&2
  exit 1
fi
sizes() { q ls-tree -r -l qa-logs -- "$@" | awk -F'\t' '{ split($1, m, " "); if (m[2] == "blob") print m[4], $2 }'; }
if [ "$all" = 1 ]; then
  mapfile -t folders < <(sizes pr | awk '$1 == "0" { print $2 }' | { grep -E '^pr/[0-9]+/[0-9a-f]{7}/review-[0-9TZ]+/run-[0-9]+\.log$' || true; } | sed 's#/[^/]*$##' | sort -u)
else
  mapfile -t folders < <(printf '%s\n' "${folders[@]}" | sort -u)
fi
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
script_at="$(git -C "$here" rev-parse --short=8 HEAD 2>/dev/null || echo unknown)"
started="$(date +%s)"

calls=0 since=0 left="" reset=0 first="" low="" streak=0 stop=0
hdr() { awk -v k="$1" '{ sub(/\r$/, "") } NR > 1 && $0 == "" { exit } { i = index($0, ":"); if (i && tolower(substr($0, 1, i - 1)) == k && v == "") v = substr($0, i + 1) } END { gsub(/^ +| +$/, "", v); print v }' "$work/h"; }
pause() { [ "$calls" = 0 ] || sleep 1; calls=$((calls + 1)); }
saw() { left="$1" reset="$2" since=0; [ -n "$first" ] || first="$1"; [ -n "$low" ] && [ "$low" -le "$1" ] || low="$1"; }
allowance() {
  local r
  pause
  if ! r="$(gh api rate_limit --jq '"\(.resources.core.remaining) \(.resources.core.reset)"' 2> "$work/r/rl.err")" || ! [[ "$r" =~ ^[0-9]+\ [0-9]+$ ]]; then
    echo "rebuild-run-logs: the account's allowance could not be read ($(head -n 1 "$work/r/rl.err")); stopping" >&2
    return 1
  fi
  saw ${r% *} ${r#* }
}
budget() {
  if [ -z "$left" ] || [ "$since" -ge 20 ]; then allowance || return 1; fi
  while [ $((left - since)) -le "$floor" ]; do
    local wait=$((reset - $(date +%s) + 1))
    [ "$wait" -gt 0 ] || wait=60
    echo "rebuild-run-logs: $((left - since)) requests left of the account's allowance, and $floor stay for the other agents: pausing $wait s, until it resets"
    sleep "$wait"
    allowance || return 1
  done
}
limited() {
  local status
  status="$(awk 'NR == 1 { print $2 }' "$work/h")"
  [ "$status" = 429 ] || { [ "$status" = 403 ] && { grep -qi 'rate limit' "$work/h" "$work/r/err" || [ "$(hdr x-ratelimit-remaining)" = 0 ]; }; }
}
ask() {
  local try rc wait ra rs
  for try in 1 2; do
    if [ "$try" = 1 ]; then budget || return 9; fi
    pause; since=$((since + 1))
    : > "$work/h"
    rc=0; "$@" || rc=$?
    [ "$try" = 1 ] || left=""
    ra="$(hdr x-ratelimit-remaining)" rs="$(hdr x-ratelimit-reset)"
    if [[ "$ra" =~ ^[0-9]+$ ]] && [[ "$rs" =~ ^[0-9]+$ ]]; then saw "$ra" "$rs"; fi
    [ "$rc" != 0 ] || return 0
    limited || return "$rc"
    if [ "$try" = 2 ]; then
      echo "rebuild-run-logs: GitHub refused again after the wait it asked for ($(head -n 1 "$work/r/err")); stopping" >&2
      return 9
    fi
    ra="$(hdr retry-after)"
    if [[ "$ra" =~ ^[0-9]+$ ]]; then wait="$ra"
    elif [ "$(hdr x-ratelimit-remaining)" = 0 ] && [[ "$rs" =~ ^[0-9]+$ ]]; then wait=$((rs - $(date +%s) + 1)); [ "$wait" -gt 0 ] || wait=1
    else wait=60; fi
    echo "rebuild-run-logs: rate limited ($(head -n 1 "$work/r/err")): waiting $wait s, then asking once more"
    sleep "$wait"
  done
}
list_runs() {
  if gh api -i "repos/$repo/actions/runs?head_sha=$1&per_page=100" > "$work/r/out" 2> "$work/r/err"; then
    tr -d '\r' < "$work/r/out" | sed -n '1,/^$/p' > "$work/h"
    tr -d '\r' < "$work/r/out" | sed '1,/^$/d' > "$work/r/runs.json"
    return 0
  fi
  cp "$work/r/out" "$work/h"
  return 1
}
fetch_log() { run_log "$repo" "$1" "$work/r" "$work/h"; }

record() {
  {
    echo "# Run logs rebuilt in $f"
    echo
    echo "- Rebuilt: $(date -u -d "@$started" +%Y-%m-%dT%H:%M:%SZ), by \`scripts/qa/rebuild-run-logs.sh\` at $script_at."
    echo "- The folder was saved at $(date -u -d "@$saved_at" +%Y-%m-%dT%H:%M:%SZ) with an empty file for each run below."
    echo "- Each log was read from GitHub as \`archive-review.sh\` reads one today: the run's log zip,"
    echo "  \`GET repos/$repo/actions/runs/<id>/logs\`, as text, masked, and scanned by \`save-log.sh\`."
    echo "  Only the run logs marked filled changed in the folder, each from 0 bytes."
    echo "- Reviewed commit: \`$sha\`"
    echo
    printf '%s\n' "${lines[@]}"
  } > "$stage/$name.rebuild-$stamp.md"
}
n_saved=0 n_none=0 n_failed=0 filled=0 bytes=0 expired=0 never=0 withheld=0 failed=0 recorded=0 done_folders=0
for f in "${folders[@]}"; do
  [ "$stop" = 0 ] || break
  parent="${f%/*}" name="${f##*/}"
  if ! q cat-file -e "qa-logs:$f/review.md" 2>/dev/null; then
    echo "$f: failed, qa-logs holds no such review folder"; n_failed=$((n_failed + 1)); done_folders=$((done_folders + 1)); continue
  fi
  mapfile -t empties < <(sizes "$f/" | awk '$1 == "0" { print $2 }' | { grep -E "^$f/run-[0-9]+\.log$" || true; } | sed -E 's#.*/run-([0-9]+)\.log$#\1#')
  notes=""
  for r in $(q ls-tree --name-only qa-logs -- "$parent/" | { grep -E "^$f\.rebuild-[0-9TZ]+\.md$" || true; }); do
    notes+="$(q show "qa-logs:$r" | { grep -E '^- run [0-9]+: (expired|never had a log|withheld)' || true; })"$'\n'
  done
  todo=()
  for id in "${empties[@]}"; do
    if grep -qE "^- run $id: " <<<"$notes"; then recorded=$((recorded + 1)); else todo+=("$id"); fi
  done
  done_folders=$((done_folders + 1))
  if [ "${#empties[@]}" = 0 ]; then
    echo "$f: nothing to rebuild (no run log is empty)"; n_none=$((n_none + 1)); continue
  fi
  if [ "${#todo[@]}" = 0 ]; then
    echo "$f: nothing to rebuild (${#empties[@]} empty run log$([ "${#empties[@]}" = 1 ] || echo s), recorded already as expired, never had a log or withheld)"
    n_none=$((n_none + 1)); continue
  fi
  review="$(q show "qa-logs:$f/review.md")"
  sha="$(sed -nE '/^- Reviewed commit: `[0-9a-f]{40}`$/ { s/^[^`]*`([0-9a-f]{40})`$/\1/p; q }' <<<"$review")"
  saved_at="$(q log --format=%ct qa-logs -- "$f/review.md" | tail -n 1)"
  if [ "${#sha}" != 40 ] || [ "${sha:0:7}" != "$(cut -d/ -f3 <<<"$f")" ] || [ -z "$saved_at" ]; then
    echo "$f: failed, its review.md does not name the reviewed commit"; n_failed=$((n_failed + 1)); continue
  fi
  rc=0; ask list_runs "$sha" || rc=$?
  if [ "$rc" = 9 ]; then stop=1; echo "$f: not saved, the run stopped"; break; fi
  if [ "$rc" != 0 ]; then
    streak=$((streak + 1))
    echo "$f: failed, the runs on ${sha:0:7} could not be listed ($(head -n 1 "$work/r/err"))"; n_failed=$((n_failed + 1))
    if [ "$streak" -ge 3 ]; then echo "rebuild-run-logs: three requests in a row failed; stopping" >&2; stop=1; fi
    continue
  fi
  streak=0
  if ! runs="$(jq -re 'if (.total_count | type) == "number" and .total_count <= 100 then [.workflow_runs[] | "\(.id) \(.run_attempt) \(.run_started_at) \(.status) \(.conclusion) \(.head_sha)"] | join("\n") else error end' "$work/r/runs.json" 2>/dev/null)"; then
    echo "$f: failed, GitHub's list of runs on ${sha:0:7} is not one page of at most 100 runs"; n_failed=$((n_failed + 1)); continue
  fi
  stage="$work/stage"
  rm -rf "$stage" && mkdir -p "$stage/$name"
  lines=()
  for id in "${todo[@]}"; do
    row="$(awk -v id="$id" '$1 == id' <<<"$runs")"
    if [ -z "$row" ]; then lines+=("- run $id: failed: GitHub lists no such run on ${sha:0:7}; left empty, asked again by the next rebuild"); continue; fi
    read -r _ attempt at status conclusion head <<<"$row"
    if [ "$head" != "$sha" ] || [ "$status" != completed ]; then lines+=("- run $id: failed: the run is $status on ${head:0:7}; left empty, asked again by the next rebuild"); continue; fi
    if [ "$attempt" -gt 1 ] && [ "$(date -u -d "$at" +%s)" -gt "$saved_at" ]; then
      lines+=("- run $id: failed: its attempt $attempt started at $at, after the folder was saved, so its log is not the one the folder missed; left empty, asked again by the next rebuild"); continue
    fi
    rc=0; ask fetch_log "$id" || rc=$?
    case "$rc" in
      0) streak=0
         keep_log < "$work/r/log" > "$stage/$name/run-$id.log"
         size="$(stat -c %s "$stage/$name/run-$id.log")"
         if [ "$size" = 0 ]; then
           rm "$stage/$name/run-$id.log"
           lines+=("- run $id: never had a log: its log zip holds no file (the run ended $conclusion); left empty, as it should be")
         else
           lines+=("- run $id: filled, $size bytes")
         fi ;;
      4) streak=0; lines+=("- run $id: expired: its log zip answered HTTP 410, GitHub no longer has it; left empty") ;;
      5) streak=0; lines+=("- run $id: failed: its log zip could not be read; left empty, asked again by the next rebuild") ;;
      9) stop=1; break ;;
      *) streak=$((streak + 1)); lines+=("- run $id: failed: $(head -n 1 "$work/r/err"); left empty, asked again by the next rebuild") ;;
    esac
    if [ "$streak" -ge 3 ]; then echo "rebuild-run-logs: three requests in a row failed; stopping" >&2; stop=1; break; fi
  done
  if [ "$stop" = 1 ]; then echo "$f: not saved, the run stopped"; break; fi
  record
  echo "$f:"
  printf '  %s\n' "${lines[@]}"
  if ! grep -qv ': failed: ' <<<"$(printf '%s\n' "${lines[@]}")"; then
    echo "  not saved: every run asked failed"; n_failed=$((n_failed + 1)); failed=$((failed + ${#lines[@]})); continue
  fi
  if [ "$dry" = 1 ]; then
    echo "  dry run: nothing saved"
  else
    for try in 1 2; do
      rc=0; QA_LOGS_FILL="$parent" "$here/save-log.sh" "$stage" "$parent" "qa-logs: rebuild the empty run logs of $f" > "$work/said" 2>&1 || rc=$?
      sed 's/^/  /' "$work/said"
      [ "$rc" = 3 ] && [ "$try" = 1 ] || break
      mapfile -t flagged < <(awk '/^RuleID:/ { r = $2 } /^File:/ { print $2, r }' "$work/said" | { grep -E "^$name/run-[0-9]+\.log " || true; })
      [ "${#flagged[@]}" -gt 0 ] && [ "${#flagged[@]}" = "$(grep -c '^File:' "$work/said")" ] || break
      for x in "${flagged[@]}"; do
        id="${x%% *}" id="${id##*/run-}" id="${id%.log}"
        rm -f "$stage/$name/run-$id.log"
        for i in "${!lines[@]}"; do
          [[ "${lines[i]}" != "- run $id: "* ]] || lines[i]="- run $id: withheld: the secret scan flagged it (rule ${x##* }); left empty, not asked again"
        done
      done
      record
      echo "  saving again without the logs the scan flagged"
    done
    if [ "$rc" != 0 ] || ! grep -q '^saved:' "$work/said"; then
      echo "  not saved (save-log.sh exit $rc); every run of this folder is asked again by the next rebuild"
      n_failed=$((n_failed + 1)); failed=$((failed + ${#lines[@]})); continue
    fi
  fi
  n_saved=$((n_saved + 1))
  for l in "${lines[@]}"; do
    case "$l" in
      *": filled, "*) filled=$((filled + 1)); b="${l##*filled, }"; bytes=$((bytes + ${b%% *})) ;;
      *": expired: "*) expired=$((expired + 1)) ;;
      *": never had a log: "*) never=$((never + 1)) ;;
      *": withheld: "*) withheld=$((withheld + 1)) ;;
      *) failed=$((failed + 1)) ;;
    esac
  done
done
[ "$calls" = 0 ] || [ "$stop" = 1 ] || allowance || true
verb=saved; [ "$dry" = 0 ] || verb="read (dry run)"
echo "rebuild-run-logs: ${#folders[@]} folders: $n_saved $verb, $n_none with nothing to rebuild, $n_failed failed, $((${#folders[@]} - done_folders)) not reached$([ "$stop" = 0 ] || echo ', stopped')"
echo "rebuild-run-logs: run logs: $filled filled ($bytes bytes), $expired expired, $never never had a log, $withheld withheld, $failed failed, $recorded recorded already"
echo "rebuild-run-logs: $calls requests to GitHub in $(($(date +%s) - started)) s, one at a time, at least 1 s apart; allowance at the start ${first:-unread}, lowest ${low:-unread}, at the end ${left:-unread}"
[ "$stop" = 0 ] && [ "$n_failed" = 0 ] && [ "$failed" = 0 ]
