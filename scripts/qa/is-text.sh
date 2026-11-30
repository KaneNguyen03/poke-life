#!/usr/bin/env bash
# is-text.sh <file>
#
# Exit 0 when the whole file is text: a regular file, not a symlink, with no NUL byte, that is
# valid UTF-8 from its first byte to its last. Otherwise prints why and exits 1.
set -euo pipefail
f="${1:?file}"
if [ -L "$f" ] || [ ! -f "$f" ]; then echo "not a regular file"; exit 1; fi
if [ "$(tr -d '\000' < "$f" | wc -c)" -ne "$(stat -c %s -- "$f")" ]; then echo "NUL bytes"; exit 1; fi
iconv -f UTF-8 -t UTF-8 -- "$f" > /dev/null 2>&1 || { echo "not valid UTF-8"; exit 1; }
