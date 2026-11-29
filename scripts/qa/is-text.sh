#!/usr/bin/env bash
# is-text.sh <file>
#
# Exit 0 when the whole file is text that gitleaks reads directly (plain text, logs, Markdown,
# XML, JSON); otherwise print what it is and exit 1. Only such files go to the qa-logs branch,
# which is never rewritten: a container (image, zip, trace, PDF) can hide a token from the scan in
# ways no list of formats keeps up with (a zip appended to a PNG, a compressed PNG text chunk, zips
# nested deeper than the scan opens), so none is kept there. Decided by content, never by name:
#   1. `file --mime-type` says text/*, application/json, application/xml or application/x-ndjson
#      (an empty file is fine: there is nothing to hide);
#   2. no NUL byte anywhere, and the whole file is valid UTF-8. `file` reads only the first MiB,
#      so text with a binary tail passes step 1; and it calls UTF-16 text, whose NUL bytes split
#      every token apart for the scan, text/plain.
# Used by save-log.sh (refuses the folder) and keep-reports.sh (records the file instead).
set -euo pipefail
f="${1:?file}"
if [ -L "$f" ] || [ ! -f "$f" ]; then echo "not a regular file"; exit 1; fi
[ -s "$f" ] || exit 0
mime="$(file -b --mime-type -- "$f")"
case "$mime" in
  text/* | application/json | application/xml | application/x-ndjson) ;;
  *) echo "$mime"; exit 1 ;;
esac
if [ "$(tr -d '\000' < "$f" | wc -c)" -ne "$(stat -c %s -- "$f")" ]; then echo "$mime with NUL bytes"; exit 1; fi
iconv -f UTF-8 -t UTF-8 -- "$f" > /dev/null 2>&1 || { echo "$mime but not valid UTF-8"; exit 1; }
