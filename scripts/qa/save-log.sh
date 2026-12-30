#!/usr/bin/env bash
# save-log.sh <source-dir> <path-in-qa-logs> [message]
#
# Copies a directory of logs into the `qa-logs` branch at <path-in-qa-logs> and pushes it.
# `qa-logs` is an orphan branch that only ever grows: nothing is deleted or rewritten (the branch
# is protected: no force pushes, no deletions, enforced for admins), so a link to a file at a
# commit stays valid for the life of the project, and `main` stays clean. Layout
# (docs/quality/README.md):
#   ci/<YYYY-MM-DD>/<workflow>-<run-id>-<attempt>-<sha7>/   one attempt of one workflow run
#   ci/<YYYY-MM-DD>/<run-id>-<sha7>/                         the same, before attempts were kept
#   pr/<n>/<sha7>/review-<UTC>/                              one review
#   pr/<n>/<sha7>/live-<UTC>/                                one live-scenario run
#   pr/<n>/<sha7>/fix-<UTC>/, build-<UTC>/                   the author's evidence
#   pr/<n>/<sha7>/review-<UTC>.rebuild-<UTC>.md              the record of one rebuild of a review's run logs
#   evals/<name>/<UTC>/                                      one evaluation run
#   qa-log.md                                                the generated QA log (scripts/qa/qa-log.mjs)
#   evals/review/trend.md                                    the review eval's trend page (scripts/qa/eval-trend.mjs)
# Prints the commit and a permanent URL for the folder.
# Keeps only text (is-text.sh, by content). Each other file in a folder (image, archive, symlink,
# any binary) is left out and recorded in <path-in-qa-logs>/not-kept.txt with its reason, name,
# size and sha256; the save still exits 0 and prints "not kept: <n>".
# Exit 0: saved (also when the folder is in qa-logs already, byte for byte as scanned), or nothing
# changed. Exit 2: a path outside the layout. Exit 1: try again later or fix the call (the folder
# exists already with other content, a tool is missing, a file cannot be read or copied for the
# scan, gitleaks does not finish in 120 s or ends abnormally, its report cannot be checked, the push
# failed, or lost a race and no retry begun in 240 s landed, the remote could not be asked after the push,
# its qa-logs does not hold the commit, or QA_LOGS_RACE_MS is not three whole numbers of at most
# nine digits; a path outside the layout is refused first, with exit 2).
# A push that loses a race with another push is made again on the new tip after a random wait drawn
# from a window that starts at 2 s and doubles up to 8 s, until 240 s after the first try; then
# exit 1. The clock is read again after each wait, and no retry starts at or after the deadline.
# A retry whose fetch of qa-logs fails waits and tries again the same way. A folder that another
# save landed meanwhile, whole or in part, is one that exists already: nothing is added to it.
# Any other push error ends the save at once.
# The 240 s are per save. test-logs (10 minutes) makes up to four
# saves, the run's and one per planted tier, and stops at the first that fails. qa-log (15 minutes)
# makes one per review not yet kept, then qa-log.md and the trend page, and goes on after a failed
# review save: against a remote that refuses every push as a race, three such reviews and qa-log.md take
# more than 960 s and run into its time limit.
# QA_LOGS_RACE_MS="<deadline> <first window> <largest window>" in milliseconds overrides
# "240000 2000 8000" (the self-test shortens them).
# Exit 3, "this content may not be kept": gitleaks flags a kept file, the file names, or the commit
# message and its author, or does not report one of them as read to its end; the commit read back
# before the push is not what the scan read; a file holds the value of a token from the environment;
# or a single-file source is not text.
# QA_LOGS_REMOTE overrides the remote URL (the self-test pushes to a local bare repository).
# QA_LOGS_REPLACE=<path> lets qa-log.md or evals/review/trend.md, regenerated, replace itself; nothing else is
# replaced, but a run log of 0 bytes filled once by QA_LOGS_FILL.
# QA_LOGS_FILL=pr/<n>/<sha7>, with the same <path-in-qa-logs>, fills run logs that are empty in that
# folder's reviews and adds rebuild records beside them (rebuild-run-logs.sh): the source holds only
# review-<UTC>/run-<id>.log files, each of them a file of 0 bytes in qa-logs (or the same bytes
# already), and review-<UTC>.rebuild-<UTC>.md files beside a review folder that exists, each new (or
# the same bytes already). Anything else, or a file that is not text, saves nothing (exit 2, 1 or 3);
# every other file of qa-logs stays as it is, and the commit is checked for that before the push.
# Self-test: scripts/qa/qa.test.sh
# Example: scripts/qa/save-log.sh /tmp/qa14 "pr/14/$(git rev-parse --short=7 HEAD)/review-$(date -u +%Y%m%dT%H%M%SZ)"
set -euo pipefail

src="${1:?source directory}"
dest="${2:?path in qa-logs}"
msg="${3:-qa-logs: add $dest}"
replace="${QA_LOGS_REPLACE:-}"
fill="${QA_LOGS_FILL:-}"
race="${QA_LOGS_RACE_MS:-240000 2000 8000}"
if [ -n "$replace" ] && { [ "$replace" != "$dest" ] || ! [[ "$dest" =~ ^(qa-log\.md|evals/review/trend\.md)$ ]]; }; then
  echo "save-log: QA_LOGS_REPLACE replaces only qa-log.md and evals/review/trend.md; logs are never overwritten" >&2
  exit 2
fi
if [ -n "$fill" ] && { [ "$fill" != "$dest" ] || ! [[ "$dest" =~ ^pr/[0-9]+/[0-9a-f]{7}$ ]] || [ ! -d "$src" ] || [ -n "$replace" ]; }; then
  echo "save-log: QA_LOGS_FILL fills one pr/<n>/<sha7> folder given as the path, from a source folder; nothing else" >&2
  exit 2
fi
[ -e "$src" ] || { echo "save-log: $src does not exist" >&2; exit 2; }
shown="$src"; [ -d "$src" ] || shown="the file given"
if [ -z "$fill" ] && { ! [[ "$dest" =~ ^(ci/[0-9]{4}-[0-9]{2}-[0-9]{2}/([a-z0-9-]+-)?[0-9]+(-[0-9]+)?-[0-9a-f]{7}|pr/[0-9]+/[0-9a-f]{7}/(review|live|fix|build)-[0-9TZ]+|evals/[a-z0-9-]+/[0-9TZ]+[a-z0-9-]*|qa-log\.md|evals/review/trend\.md)$ ]] || [[ "$dest" == *..* ]]; }; then
  echo "save-log: '$dest' does not follow the layout (see the header of this script)" >&2
  exit 2
fi
if [ "$dest" = evals/review/trend.md ] && [ -d "$src" ]; then
  echo "save-log: evals/review/trend.md is one file; a folder is never saved there" >&2
  exit 2
fi
[[ "$race" =~ ^(0|[1-9][0-9]{0,8})( (0|[1-9][0-9]{0,8})){2}$ ]] || { echo "save-log: QA_LOGS_RACE_MS is not three whole numbers of at most nine digits (milliseconds, no leading zeros, one space apart); nothing was saved" >&2; exit 1; }
read -r race_limit window window_max <<<"$race"

for var in ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GH_TOKEN GITHUB_TOKEN; do
  val="${!var:-}"
  if [ ${#val} -gt 8 ] && grep -rqsF -- "$val" "$src"; then
    echo "save-log: $shown contains the value of \$$var; redact it first" >&2
    exit 3
  fi
done
for tool in gitleaks iconv node timeout; do
  if ! command -v "$tool" >/dev/null; then
    echo "save-log: $tool is not installed, so nothing can be checked and scanned for secrets; nothing was saved." >&2
    echo "          Install gitleaks 8.30.1 (https://github.com/gitleaks/gitleaks/releases), iconv, node and coreutils, and run again." >&2
    exit 1
  fi
done
here="$(cd "$(dirname "$0")" && pwd)"
not_text="$(cat "$here/not-text-exit")" || { echo "save-log: cannot read $here/not-text-exit; nothing was saved" >&2; exit 1; }
stage="$(mktemp -d)"; scan="$(mktemp -d)"; tmp="$(mktemp -d)"
trap 'rm -rf "$stage" "$scan" "$tmp"' EXIT
if ! { if [ -d "$src" ]; then cp -R "$src/." "$stage/"; else cp "$src" "$stage/"; fi; } 2>/dev/null; then
  echo "save-log: a file or folder in the source could not be read, so it cannot be scanned; nothing was saved" >&2
  exit 1
fi
chmod -R u+w "$stage"
: > "$tmp/not-kept"
while IFS= read -r -d '' f; do
  rel="${f#"$stage"/}"
  rc=0; why="$("$here/is-text.sh" "$f")" || rc=$?
  [ "$rc" = 0 ] && continue
  if [ "$rc" != "$not_text" ]; then echo "save-log: a file could not be checked for text ($why); nothing was saved" >&2; exit 1; fi
  if [ ! -d "$src" ]; then echo "save-log: the file given is not text ($why); nothing was saved" >&2; exit 3; fi
  if [ -n "$fill" ]; then echo "save-log: a fill keeps text only, and $rel is not text ($why); nothing was saved" >&2; exit 3; fi
  sum="(not a regular file)"
  if [ -f "$f" ] && [ ! -L "$f" ]; then sum="$(sha256sum < "$f" | cut -d' ' -f1)"; fi
  printf 'not text (%s): %s (%s bytes, sha256 %s)\n' "$why" "$rel" "$(stat -c %s -- "$f")" "$sum" >> "$tmp/not-kept"
  rm -f -- "$f"
done < <(find "$stage" ! -type d -print0)
skipped=$(grep -c '' "$tmp/not-kept" || true)
if [ "$skipped" -gt 0 ]; then
  cat "$tmp/not-kept" >> "$stage/not-kept.txt"
  echo "save-log: $skipped file(s) not text, left out and recorded in not-kept.txt" >&2
fi
filled="$(cd "$stage" && find . ! -type d -printf '%P\n')"
if [ -n "$fill" ] && { [ -z "$filled" ] || grep -qvxE 'review-[0-9TZ]+/run-[0-9]+\.log|review-[0-9TZ]+\.rebuild-[0-9TZ]+\.md' <<<"$filled"; }; then
  echo "save-log: a fill holds only review-<UTC>/run-<id>.log and review-<UTC>.rebuild-<UTC>.md files; nothing was saved" >&2
  exit 2
fi
repo="$(git rev-parse --show-toplevel)"
slug="${GITHUB_REPOSITORY:-$(git -C "$repo" remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')}"
url="${QA_LOGS_REMOTE:-https://github.com/$slug.git}"
if [ -z "${QA_LOGS_REMOTE:-}" ] && [ -n "${GH_TOKEN:-}" ] && [ -n "${GITHUB_ACTIONS:-}" ]; then
  url="https://x-access-token:${GH_TOKEN}@github.com/$slug.git"
fi

name="${GIT_AUTHOR_NAME:-$(git -C "$repo" config user.name || echo qa-logs)}"
email="${GIT_AUTHOR_EMAIL:-$(git -C "$repo" config user.email || echo qa-logs@users.noreply.github.com)}"
gitc=(env -i "PATH=$PATH" GIT_CONFIG_NOSYSTEM=1 GIT_ATTR_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_NO_REPLACE_OBJECTS=1
  GIT_ALLOW_PROTOCOL=file:http:https GIT_TERMINAL_PROMPT=0 "GIT_AUTHOR_NAME=$name" "GIT_AUTHOR_EMAIL=$email"
  "GIT_COMMITTER_NAME=${GIT_COMMITTER_NAME:-$name}" "GIT_COMMITTER_EMAIL=${GIT_COMMITTER_EMAIL:-$email}")
for var in http_proxy https_proxy HTTPS_PROXY all_proxy ALL_PROXY no_proxy NO_PROXY GIT_SSL_CAINFO GIT_SSL_CAPATH; do
  [ -z "${!var+set}" ] || gitc+=("$var=${!var}")
done
helper=
if [ -z "${GITHUB_ACTIONS:-}" ] && [ -z "${QA_LOGS_REMOTE:-}" ]; then
  helper='!gh auth git-credential'
  gitc+=("GH_CONFIG_DIR=${GH_CONFIG_DIR:-${XDG_CONFIG_HOME:-${HOME:-}/.config}/gh}")
  for var in GH_TOKEN GITHUB_TOKEN; do [ -z "${!var+set}" ] || gitc+=("$var=${!var}"); done
fi
gitc+=(git -C "$tmp" -c core.hooksPath=/dev/null)
tgit() { "${gitc[@]}" "$@"; }
tgit init -q --template=
tgit remote add origin "$url"
[ -z "$helper" ] || tgit config credential.helper "$helper"

scan_limit=120
mark="save-log-read-mark-$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')"
end_with_mark() { [ -z "$(tail -c 1 "$1")" ] || echo >> "$1"; printf '\n%s\n' "$mark" >> "$1"; }
mkdir "$scan/0" "$scan/1"
find "$stage" ! -type d -printf '%P\n' > "$scan/0/file.txt"; end_with_mark "$scan/0/file.txt"
ident="$(for who in AUTHOR COMMITTER; do tgit var "GIT_${who}_IDENT" | sed -E 's/ [0-9]+ [-+][0-9]{4}$//'; done)"
printf '%s\n%s\n' "$msg" "$ident" > "$scan/1/file.txt"
end_with_mark "$scan/1/file.txt"
label=("the list of file names" "the commit message and its author")
copy=("(file names)" "(commit message and author)")
uncopied=()
n=1
while IFS= read -r -d '' f; do
  n=$((n + 1)); name=file.txt
  if [[ "$(basename "$f")" =~ ^(run-[0-9]+|failed-jobs)\.log$ ]]; then name="$(basename "$f")"; fi
  { mkdir "$scan/$n" && cat "$f" > "$scan/$n/$name" && end_with_mark "$scan/$n/$name"; } 2>/dev/null || uncopied+=("$n")
  label[n]="${f#"$stage"/}"; copy[n]="$n/$name"
done < <(find "$stage" ! -type d -print0)
code=0
(cd "$scan" && timeout -k 5 "$scan_limit" gitleaks dir . --no-banner --redact --log-level error --ignore-gitleaks-allow \
  -c "$here/gitleaks-logs.toml" --report-format json --report-path "$tmp/report.json") > "$tmp/found" 2>&1 || code=$?
case "$code" in
  0 | 1) ;;
  124) echo "save-log: gitleaks did not finish in $scan_limit s; nothing was saved" >&2; exit 1 ;;
  *) cat "$tmp/found"; echo "save-log: gitleaks did not end normally (exit $code); nothing was saved" >&2; exit 1 ;;
esac
rc=0; check="$(node "$here/scan-check.mjs" "$tmp/report.json" "$scan" "$((n + 1))")" || rc=$?
if [ "$rc" != 0 ]; then
  cat "$tmp/found"
  echo "save-log: the report of the secret scan could not be checked (gitleaks exit $code); nothing was saved" >&2
  exit 1
fi
cleared=0
if ! grep -qxE '(finding 0 .*|unread 0)' <<<"$check"; then
  cleared=1
  for i in "${!label[@]}"; do [ "$i" -lt 2 ] || copy[i]="${label[i]}"; done
fi
while read -r kind i rule line; do
  [ "$kind" = finding ] || continue
  printf 'RuleID:      %s\nFile:        %s\nLine:        %s\nFingerprint: %s:%s:%s\n\n' "$rule" "${copy[i]}" "$line" "${copy[i]}" "$rule" "$line"
done <<<"$check"
for i in "${uncopied[@]}"; do echo "save-log: ${copy[i]}: no scan copy could be made; nothing was saved" >&2; done
unread="$(sed -n 's/^unread //p' <<<"$check")"
[ "$cleared" = 1 ] || unread="$(grep -xE '0|1' <<<"$unread" || true)"
for i in $unread; do
  [[ " ${uncopied[*]} " == *" $i "* ]] || echo "save-log: ${label[i]}: the secret scan did not report it as read to its end; nothing was saved" >&2
done
if grep -q '^finding ' <<<"$check"; then echo "save-log: gitleaks found a secret in $shown; nothing was saved" >&2; fi
[ "${#uncopied[@]}" = 0 ] || exit 1
if grep -q '^finding ' <<<"$check"; then exit 3; fi
[ -z "$unread" ] || exit 3
rm -rf "$tmp/found" "$tmp/not-kept" "$tmp/report.json"
scanned_blobs() {
  if [ -d "$src" ]; then
    mapfile -d '' paths < <(cd "$stage" && find . ! -type d -printf '%P\0')
    sums=(); [ "${#paths[@]}" = 0 ] || mapfile -t sums < <(printf '%s\0' "${paths[@]/#/$stage/}" | xargs -0 "${gitc[@]}" hash-object --no-filters --)
    for i in "${!paths[@]}"; do printf '%s %s\0' "${sums[i]}" "$dest/${paths[i]}"; done
  else
    printf '%s %s\0' "$(tgit hash-object --no-filters -- "$stage/$(basename "$src")")" "$dest"
  fi | LC_ALL=C sort -z
}
readme=$'# qa-logs\n\nTest, review and live-scenario logs for poke-life. Append-only. Layout and index: docs/quality/README.md on main.\n'
dest_re="$(sed 's/[.]/\\./g' <<<"$dest")"
drop_re="$dest_re(/|$)"
[ -z "$fill" ] || drop_re="$dest_re/($(sed 's/[.]/\\./g' <<<"$filled" | paste -sd '|'))$"
tree_of() { tgit ls-tree -r -z "$1" | sed -zE 's/^[0-7]+ [a-z]+ ([0-9a-f]+)\t/\1 /' | LC_ALL=C sort -z; }
expected_tree() {
  {
    if [ -n "$parent" ]; then tree_of "$parent" | { grep -zvE "^[0-9a-f]+ $drop_re" || true; }
    else printf '%s README.md\0' "$(printf '%s' "$readme" | tgit hash-object --stdin)"; fi
    scanned_blobs
  } | LC_ALL=C sort -z
}
differs() {
  local body; body="$(tgit cat-file commit "$sha")"
  if ! cmp -s <(expected_tree) <(tree_of "$(sed -n '1s/^tree //p' <<<"$body")"); then echo "its files"; return; fi
  [ "$(sed -nE '2,/^$/{/^((author|committer) .*)?$/d;p}' <<<"$body")" = "${parent:+parent $parent}" ] || { echo "its parent"; return; }
  [ "$(sed '1,/^$/d' <<<"$body")" = "$(printf '%s\n' "$msg")" ] || { echo "its message"; return; }
  [ "$(sed -nE '/^$/q; s/^(author|committer) (.*) [0-9]+ [-+][0-9]{4}$/\2/p' <<<"$body")" = "$ident" ] || echo "its author or committer"
}
saved() {
  echo "saved: $dest"
  [ "$skipped" -eq 0 ] || echo "not kept: $skipped (see $dest/not-kept.txt)"
  echo "commit: $1"
  echo "url: https://github.com/$slug/tree/$1/$dest"
  exit 0
}

in_time() {
  left=$((deadline - $(date +%s%3N)))
  [ "$left" -le 0 ] || return 0
  echo "save-log: could not push in $((race_limit / 1000)) s (pushes lost to a race: $lost; retries that could not fetch qa-logs: $((attempt - 1 - lost))); nothing was saved, run the same save again" >&2
  exit 1
}
deadline=$(($(date +%s%3N) + race_limit)) lost=0
for ((attempt = 1; ; attempt++)); do
  if [ "$attempt" -gt 1 ]; then
    in_time
    pause=$((RANDOM * window / 32768))
    [ "$pause" -le "$left" ] || pause=$left
    pause="$((pause / 1000)).$(printf '%03d' $((pause % 1000)))"
    echo "save-log: trying again in $pause s (window $((window / 1000)).$(printf '%03d' $((window % 1000))) s)" >&2
    sleep "$pause"
    in_time
    window=$((window * 2 < window_max ? window * 2 : window_max))
  fi
  if tgit fetch -q --depth 1 origin qa-logs 2>/dev/null; then
    tgit checkout -q -B qa-logs FETCH_HEAD
  elif [ "$attempt" -gt 1 ]; then
    echo "save-log: qa-logs could not be fetched for attempt $attempt, after a race with another push; trying again" >&2
    continue
  else
    tgit checkout -q --orphan qa-logs
    printf '%s' "$readme" > "$tmp/README.md"
  fi
  parent="$(tgit rev-parse -q --verify HEAD || true)"
  if [ -n "$fill" ]; then
    while IFS= read -r rel; do
      at="$tmp/$dest/$rel"
      if [[ "$rel" == *.md ]]; then
        [ -d "$tmp/$dest/${rel%%.rebuild-*}" ] || { echo "save-log: $dest/${rel%%.rebuild-*} is not in qa-logs; a rebuild record goes only beside a review folder; nothing was saved" >&2; exit 1; }
        { [ ! -e "$at" ] && [ ! -L "$at" ]; } || cmp -s "$at" "$stage/$rel" || { echo "save-log: $dest/$rel already exists in qa-logs with other content; logs are never overwritten" >&2; exit 1; }
      elif ! { [ -f "$at" ] && [ ! -L "$at" ] && { [ ! -s "$at" ] || cmp -s "$at" "$stage/$rel"; }; }; then
        echo "save-log: $dest/$rel in qa-logs is not an empty run log; logs are never overwritten, nothing was saved" >&2
        exit 1
      fi
    done <<<"$filled"
  elif [ "$replace" != "$dest" ] && tgit cat-file -e "$parent:$dest" 2>/dev/null; then
    if cmp -s <(tree_of "$parent" | { grep -zE "^[0-9a-f]+ $dest_re(/|$)" || true; }) <(scanned_blobs); then
      echo "save-log: $dest is in qa-logs already, byte for byte as scanned" >&2
      saved "$parent"
    fi
    echo "save-log: $dest already exists in qa-logs with other content; logs are never overwritten" >&2
    exit 1
  fi
  if [ -d "$src" ]; then mkdir -p "$tmp/$dest" && cp -R "$stage/." "$tmp/$dest/"; else mkdir -p "$(dirname "$tmp/$dest")" && cp "$stage/$(basename "$src")" "$tmp/$dest"; fi
  tgit add -A
  if tgit diff --cached --quiet; then
    if ! cmp -s <(expected_tree) <(tree_of "$(tgit write-tree)"); then
      echo "save-log: the commit to be pushed is not what the scan read (its files); nothing was saved" >&2
      exit 3
    fi
    echo "save-log: nothing changed in $dest"; exit 0
  fi
  tgit commit -q --no-verify --cleanup=verbatim -m "$msg"
  sha="$(tgit rev-parse HEAD)"
  why="$(differs)"
  if [ -n "$why" ]; then
    echo "save-log: the commit to be pushed is not what the scan read ($why); nothing was saved" >&2
    exit 3
  fi
  if err="$(tgit push -q --no-verify origin "$sha:refs/heads/qa-logs" 2>&1)"; then
    for try in 1 2 3 4 5; do
      tgit fetch -q origin qa-logs 2>/dev/null && break
      if [ "$try" = 5 ]; then
        echo "save-log: pushed $sha, but the remote could not be asked whether qa-logs holds it; run the same save again to find out" >&2
        exit 1
      fi
      sleep $((try * 2))
    done
    if ! tgit merge-base --is-ancestor "$sha" FETCH_HEAD 2>/dev/null; then
      echo "save-log: the remote's qa-logs does not hold the commit that was pushed; it may not be saved" >&2
      exit 1
    fi
    saved "$sha"
  fi
  echo "save-log: push rejected (attempt $attempt): $(printf '%s' "$err" | tr '\n' ' ' | cut -c1-300)" >&2
  if ! grep -qiE 'fetch first|non-fast-forward|cannot lock ref' <<<"$err"; then
    echo "save-log: not a race with another push; giving up" >&2
    exit 1
  fi
  lost=$((lost + 1))
  if [ -n "$fill" ]; then tgit reset -q --hard; else rm -rf "${tmp:?}/$dest"; fi
done
