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
# Refuses: a path outside the layout (exit 2); a folder that already exists, and any save at all
# when gitleaks, file or iconv is not installed (exit 1: no scan, no push); and, with exit 3 so a
# caller can tell "this content may not be kept" from "try again later": any file that is not
# text, whatever its name (is-text.sh: screenshots, traces, archives and other binaries stay CI
# artifacts with their 90-day life), a folder gitleaks flags, or the value of a token from the
# environment.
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
for tool in gitleaks file iconv; do
  if ! command -v "$tool" >/dev/null; then
    echo "save-log: $tool is not installed, so nothing can be checked and scanned for secrets; nothing was saved." >&2
    echo "          Install gitleaks 8.30.1 (https://github.com/gitleaks/gitleaks/releases), file and iconv, and run again." >&2
    exit 1
  fi
done
here="$(cd "$(dirname "$0")" && pwd)"
stage="$(mktemp -d)"; scan="$(mktemp -d)"; tmp="$(mktemp -d)"
trap 'rm -rf "$stage" "$scan" "$tmp"' EXIT
# What is checked and scanned is what is committed: a copy, so the source cannot change in between.
if [ -d "$src" ]; then cp -R "$src/." "$stage/"; else cp "$src" "$stage/"; fi
# Only text is kept, judged by content (is-text.sh). Each file is scanned under a neutral name,
# <n>/file.txt, because gitleaks skips paths it guesses are not text (*.png, *.gif, *.svg,
# *.zip, package-lock.json, node_modules/ and more, in any case); a run log keeps its name, for
# the one relaxation in gitleaks-logs.toml. The findings name the file as it is in the folder.
n=0; : > "$tmp/map"
while IFS= read -r -d '' f; do
  rel="${f#"$stage"/}"
  if ! why="$("$here/is-text.sh" "$f")"; then
    echo "save-log: $rel is $why, not text; only text is kept on qa-logs (binaries stay CI artifacts); nothing was saved" >&2
    exit 3
  fi
  n=$((n + 1)); name=file.txt
  if [[ "$(basename "$f")" =~ ^(run-[0-9]+|failed-jobs)\.log$ ]]; then name="$(basename "$f")"; fi
  mkdir "$scan/$n" && cp "$f" "$scan/$n/$name"
  printf '%s\t%s\n' "$scan/$n/$name" "$rel" >> "$tmp/map"
done < <(find "$stage" ! -type d -print0)
code=0
gitleaks dir "$scan" --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow \
  -c "$here/gitleaks-logs.toml" > "$tmp/found" 2>&1 || code=$?
awk -F'\t' 'FILENAME == ARGV[1] { map[$1] = $2; next }
  /^(File|Fingerprint):/ { for (k in map) { i = index($0, k); if (i) $0 = substr($0, 1, i - 1) map[k] substr($0, i + length(k)) } }
  { print }' "$tmp/map" "$tmp/found"
if [ "$code" -ne 0 ]; then echo "save-log: gitleaks found a secret in $src; nothing was saved" >&2; exit 3; fi
rm -rf "$scan" "$tmp/map" "$tmp/found"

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
