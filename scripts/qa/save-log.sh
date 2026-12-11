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
#   evals/<name>/<UTC>/                                      one evaluation run
#   qa-log.md                                                the generated QA log (scripts/qa/qa-log.mjs)
# Prints the commit and a permanent URL for the folder.
# Keeps only text (is-text.sh, by content). Each other file in a folder (image, archive, symlink,
# any binary) is left out and recorded in <path-in-qa-logs>/not-kept.txt with its reason, name,
# size and sha256; the save still exits 0 and prints "not kept: <n>".
# Exit 0: saved, or nothing changed. Exit 2: a path outside the layout. Exit 1: try again later
# or fix the call (the folder exists already, gitleaks or iconv is missing, the report of the scan
# cannot be checked, the push failed).
# Exit 3, "this content may not be kept": gitleaks flags a kept file, the file names or the commit
# message, gitleaks did not read one of them to its end, a file holds the value of a token from the
# environment, or a single-file source is not text.
# QA_LOGS_REMOTE overrides the remote URL (the self-test pushes to a local bare repository).
# QA_LOGS_REPLACE=qa-log.md lets the regenerated QA log replace itself; nothing else is replaced.
# Self-test: scripts/qa/qa.test.sh
# Example: scripts/qa/save-log.sh /tmp/qa14 "pr/14/$(git rev-parse --short=7 HEAD)/review-$(date -u +%Y%m%dT%H%M%SZ)"
set -euo pipefail

src="${1:?source directory}"
dest="${2:?path in qa-logs}"
msg="${3:-qa-logs: add $dest}"
replace="${QA_LOGS_REPLACE:-}"
if [ -n "$replace" ] && { [ "$replace" != qa-log.md ] || [ "$dest" != qa-log.md ]; }; then
  echo "save-log: QA_LOGS_REPLACE replaces only qa-log.md; logs are never overwritten" >&2
  exit 2
fi
[ -e "$src" ] || { echo "save-log: $src does not exist" >&2; exit 2; }
if ! [[ "$dest" =~ ^(ci/[0-9]{4}-[0-9]{2}-[0-9]{2}/([a-z0-9-]+-)?[0-9]+(-[0-9]+)?-[0-9a-f]{7}|pr/[0-9]+/[0-9a-f]{7}/(review|live|fix|build)-[0-9TZ]+|evals/[a-z0-9-]+/[0-9TZ]+[a-z0-9-]*|qa-log\.md)$ ]] || [[ "$dest" == *..* ]]; then
  echo "save-log: '$dest' does not follow the layout (see the header of this script)" >&2
  exit 2
fi

for var in ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GH_TOKEN GITHUB_TOKEN; do
  val="${!var:-}"
  if [ ${#val} -gt 8 ] && grep -rqF -- "$val" "$src"; then
    echo "save-log: $src contains the value of \$$var; redact it first" >&2
    exit 3
  fi
done
for tool in gitleaks iconv node; do
  if ! command -v "$tool" >/dev/null; then
    echo "save-log: $tool is not installed, so nothing can be checked and scanned for secrets; nothing was saved." >&2
    echo "          Install gitleaks 8.30.1 (https://github.com/gitleaks/gitleaks/releases), iconv and node, and run again." >&2
    exit 1
  fi
done
here="$(cd "$(dirname "$0")" && pwd)"
not_text="$(cat "$here/not-text-exit")" || { echo "save-log: cannot read $here/not-text-exit; nothing was saved" >&2; exit 1; }
stage="$(mktemp -d)"; scan="$(mktemp -d)"; tmp="$(mktemp -d)"
trap 'rm -rf "$stage" "$scan" "$tmp"' EXIT
if [ -d "$src" ]; then cp -R "$src/." "$stage/"; else cp "$src" "$stage/"; fi
: > "$tmp/not-kept"
while IFS= read -r -d '' f; do
  rel="${f#"$stage"/}"
  rc=0; why="$("$here/is-text.sh" "$f")" || rc=$?
  [ "$rc" = 0 ] && continue
  if [ "$rc" != "$not_text" ]; then echo "save-log: $rel: $why; nothing was saved" >&2; exit 1; fi
  if [ ! -d "$src" ]; then echo "save-log: $rel is not text ($why); nothing was saved" >&2; exit 3; fi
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
mark=save-log-read-mark
end_with_mark() { [ -z "$(tail -c 1 "$1")" ] || echo >> "$1"; printf '\n%s\n' "$mark" >> "$1"; }
mkdir "$scan/0" "$scan/1"
find "$stage" ! -type d -printf '%P\n' > "$scan/0/file.txt"; end_with_mark "$scan/0/file.txt"
printf '%s\n' "$msg" > "$scan/1/file.txt"; end_with_mark "$scan/1/file.txt"
label=("the list of file names" "the commit message")
printf '0/file.txt\t(file names)\n1/file.txt\t(commit message)\n' > "$tmp/map"
n=1
while IFS= read -r -d '' f; do
  n=$((n + 1)); name=file.txt
  if [[ "$(basename "$f")" =~ ^(run-[0-9]+|failed-jobs)\.log$ ]]; then name="$(basename "$f")"; fi
  mkdir "$scan/$n" && cat "$f" > "$scan/$n/$name" && end_with_mark "$scan/$n/$name"
  label[n]="${f#"$stage"/}"
  printf '%s\t%s\n' "$n/$name" "${label[n]}" >> "$tmp/map"
done < <(find "$stage" ! -type d -print0)
code=0
(cd "$scan" && gitleaks dir . --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow \
  -c "$here/gitleaks-logs.toml" --report-format json --report-path "$tmp/report.json") > "$tmp/found" 2>&1 || code=$?
rc=0; check="$(node "$here/scan-check.mjs" "$tmp/report.json" "$scan")" || rc=$?
cleared=1
if [ "$rc" != 0 ] || grep -qxE '(secret|unread) 0' <<<"$check"; then cleared=0; sed -i '3,$d' "$tmp/map"; fi
awk -F'\t' -v mark="$mark" 'FILENAME == ARGV[1] { map[$1] = $2; next }
  match($0, /^(File|Fingerprint): +/) { rest = substr($0, RLENGTH + 1); key = rest; sub(/:.*/, "", key)
    if (key in map) $0 = substr($0, 1, RLENGTH) map[key] substr(rest, length(key) + 1) }
  { block = block $0 "\n" }
  $0 ~ "^RuleID: +" mark "$" { marks = 1 }
  /^$/ { if (!marks) printf "%s", block; block = ""; marks = 0 }
  END { if (!marks) printf "%s", block }' "$tmp/map" "$tmp/found"
if [ "$rc" != 0 ]; then echo "save-log: the report of the secret scan could not be checked (gitleaks exit $code); nothing was saved" >&2; exit 1; fi
unread="$(sed -n 's/^unread //p' <<<"$check")"
[ "$cleared" = 1 ] || unread="$(grep -xE '0|1' <<<"$unread" || true)"
for n in $unread; do
  echo "save-log: ${label[n]}: the secret scan did not read it to its end (gitleaks skips a file whose first bytes carry a binary file signature); nothing was saved" >&2
done
if grep -q '^secret ' <<<"$check"; then echo "save-log: gitleaks found a secret in $src; nothing was saved" >&2; exit 3; fi
[ -z "$unread" ] || exit 3
rm -rf "$scan" "$tmp/map" "$tmp/found" "$tmp/not-kept" "$tmp/report.json"

repo="$(git rev-parse --show-toplevel)"
slug="${GITHUB_REPOSITORY:-$(git -C "$repo" remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')}"
url="${QA_LOGS_REMOTE:-https://github.com/$slug.git}"
if [ -z "${QA_LOGS_REMOTE:-}" ] && [ -n "${GH_TOKEN:-}" ] && [ -n "${GITHUB_ACTIONS:-}" ]; then
  url="https://x-access-token:${GH_TOKEN}@github.com/$slug.git"
fi

git -C "$tmp" init -q
git -C "$tmp" remote add origin "$url"
git -C "$tmp" config user.name "${GIT_AUTHOR_NAME:-$(git -C "$repo" config user.name || echo qa-logs)}"
git -C "$tmp" config user.email "${GIT_AUTHOR_EMAIL:-$(git -C "$repo" config user.email || echo qa-logs@users.noreply.github.com)}"
if [ -z "${GITHUB_ACTIONS:-}" ] && [ -z "${QA_LOGS_REMOTE:-}" ]; then git -C "$tmp" config credential.helper '!gh auth git-credential'; fi

for attempt in 1 2 3 4 5; do
  if git -C "$tmp" fetch -q --depth 1 origin qa-logs 2>/dev/null; then
    git -C "$tmp" checkout -q -B qa-logs FETCH_HEAD
  else
    git -C "$tmp" checkout -q --orphan qa-logs
    printf '# qa-logs\n\nTest, review and live-scenario logs for poke-life. Append-only. Layout and index: docs/quality/README.md on main.\n' > "$tmp/README.md"
  fi
  if [ -e "$tmp/$dest" ] && [ "$replace" != "$dest" ]; then
    echo "save-log: $dest already exists in qa-logs; logs are never overwritten" >&2
    exit 1
  fi
  if [ -d "$src" ]; then mkdir -p "$tmp/$dest" && cp -R "$stage/." "$tmp/$dest/"; else mkdir -p "$(dirname "$tmp/$dest")" && cp "$stage/$(basename "$src")" "$tmp/$dest"; fi
  git -C "$tmp" add -A
  if git -C "$tmp" diff --cached --quiet; then echo "save-log: nothing changed in $dest"; exit 0; fi
  git -C "$tmp" commit -q -m "$msg"
  if err="$(git -C "$tmp" push -q origin qa-logs 2>&1)"; then
    sha="$(git -C "$tmp" rev-parse HEAD)"
    echo "saved: $dest"
    [ "$skipped" -eq 0 ] || echo "not kept: $skipped (see $dest/not-kept.txt)"
    echo "commit: $sha"
    echo "url: https://github.com/$slug/tree/$sha/$dest"
    exit 0
  fi
  echo "save-log: push rejected (attempt $attempt): $(printf '%s' "$err" | tr '\n' ' ' | cut -c1-300)" >&2
  if ! printf '%s' "$err" | grep -qiE 'fetch first|non-fast-forward|cannot lock ref'; then
    echo "save-log: not a race with another push; giving up" >&2
    exit 1
  fi
  rm -rf "${tmp:?}/$dest"
  sleep $((attempt * 2))
done
echo "save-log: could not push after 5 attempts" >&2
exit 1
