#!/usr/bin/env bash
# keep-reports.sh <downloaded-artifacts-dir> <archive-dir>
#
# Copies into <archive-dir>/reports/ only the artifact files worth keeping for good, since a pull
# request controls what its CI run uploads and qa-logs never shrinks: *.xml (JUnit),
# coverage-summary.json, results.json, results.md and *.png, each at most 2 MB; trace*.zip
# (Playwright, from plan PR 11) at most 10 MB; 25 MB in all. Every file left out is listed, with
# the reason, in <archive-dir>/dropped.txt. A *.png or trace*.zip whose content is not a PNG or a zip
# is dropped too: save-log.sh scans images and archives only for what they really are, and refuses
# a whole folder that holds a mislabelled one.
set -euo pipefail
in="${1:?artifacts dir}"; out="${2:?archive dir}"
total=0
: > "$out/dropped.txt"
while IFS= read -r -d '' f; do
  rel="${f#"$in"/}"
  size=$(stat -c %s "$f")
  case "$(basename "$f")" in
    *.xml | coverage-summary.json | results.json | results.md | *.png) limit=2097152 ;;
    trace*.zip) limit=10485760 ;;
    *) echo "type not kept: $rel ($size bytes)" >> "$out/dropped.txt"; continue ;;
  esac
  case "$(basename "$f")" in *.png) want=image/png ;; trace*.zip) want=application/zip ;; *) want= ;; esac
  got="$(file -b --mime-type "$f")"
  if [ -n "$want" ] && [ "$got" != "$want" ]; then echo "content is $got, not $want: $rel ($size bytes)" >> "$out/dropped.txt"; continue; fi
  if [ "$size" -gt "$limit" ]; then echo "over $limit bytes: $rel ($size bytes)" >> "$out/dropped.txt"; continue; fi
  if [ $((total + size)) -gt 26214400 ]; then echo "over the 25 MB total: $rel ($size bytes)" >> "$out/dropped.txt"; continue; fi
  total=$((total + size))
  mkdir -p "$out/reports/$(dirname "$rel")" && cp "$f" "$out/reports/$rel"
done < <(find "$in" -type f -print0 | sort -z)
[ -s "$out/dropped.txt" ] || rm "$out/dropped.txt"
