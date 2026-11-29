#!/usr/bin/env bash
# keep-reports.sh <downloaded-artifacts-dir> <archive-dir> [<run-url> [<artifacts.json>]]
#
# Copies into <archive-dir>/reports/ only the artifact files worth keeping for good, since a pull
# request controls what its CI run uploads and qa-logs never shrinks: *.xml (JUnit),
# coverage-summary.json, results.json and results.md, each at most 2 MB, 25 MB in all, and only
# when the whole file is text (is-text.sh, by content: save-log.sh refuses a folder that holds
# anything else). Every other file (screenshots, Playwright traces, any binary, other names, files
# over a limit) stays a CI artifact for GitHub's 90 days and is recorded instead, one line in
# <archive-dir>/dropped.txt with the reason, path, size, sha256 and a link: the artifact's own
# page when <artifacts.json> (the run's `actions/runs/<run>/artifacts` API answer) names the
# artifact the file came from (the first folder of its path), else <run-url>.
set -euo pipefail
in="${1:?artifacts dir}"; out="${2:?archive dir}"; run_url="${3:-}"; artifacts="${4:-}"
here="$(cd "$(dirname "$0")" && pwd)"
total=0
: > "$out/dropped.txt"
link() {
  local name="${1%%/*}" id=""
  if [ "$name" != "$1" ] && [ -n "$artifacts" ] && [ -n "$run_url" ]; then
    id="$(jq -r --arg n "$name" '[.artifacts[]? | select(.name == $n) | .id] | last // empty' "$artifacts" 2>/dev/null || true)"
  fi
  if [ -n "$id" ]; then echo "$run_url/artifacts/$id"; else echo "${run_url:-(no link: run URL not given)}"; fi
}
drop() { # <reason> <file> <rel> <size>
  local sum="(a symlink, not followed)"
  [ -L "$2" ] || sum="$(sha256sum < "$2" | cut -d' ' -f1)"
  printf '%s: %s (%s bytes, sha256 %s) %s\n' "$1" "$3" "$4" "$sum" "$(link "$3")" >> "$out/dropped.txt"
}
while IFS= read -r -d '' f; do
  rel="${f#"$in"/}"
  size=$(stat -c %s "$f")
  if ! why="$("$here/is-text.sh" "$f")"; then drop "not text ($why), kept as a CI artifact only" "$f" "$rel" "$size"; continue; fi
  case "$(basename "$f")" in
    *.xml | coverage-summary.json | results.json | results.md) ;;
    *) drop "type not kept" "$f" "$rel" "$size"; continue ;;
  esac
  if [ "$size" -gt 2097152 ]; then drop "over 2097152 bytes" "$f" "$rel" "$size"; continue; fi
  if [ $((total + size)) -gt 26214400 ]; then drop "over the 25 MB total" "$f" "$rel" "$size"; continue; fi
  total=$((total + size))
  mkdir -p "$out/reports/$(dirname "$rel")" && cp "$f" "$out/reports/$rel"
done < <(find "$in" ! -type d -print0 | sort -z)
[ -s "$out/dropped.txt" ] || rm "$out/dropped.txt"
