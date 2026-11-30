#!/usr/bin/env bash
# keep-reports.sh <downloaded-artifacts-dir> <archive-dir> [<run-url> [<artifacts.json>]]
#
# Copies into <archive-dir>/reports/ the text files (is-text.sh) named *.xml, coverage-summary.json,
# results.json or results.md, each at most 2 MB, 25 MB in all. Records every other file in
# <archive-dir>/dropped.txt: reason, path, size, sha256, and the link to its artifact from
# <artifacts.json> (the run's artifacts API answer), else <run-url>.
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
