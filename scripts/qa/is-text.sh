#!/usr/bin/env bash
# is-text.sh <file>
#
# Exit 0 when the whole file is text: a regular file, not a symlink, with no NUL byte, that is
# valid UTF-8 from its first byte to its last. Exit with the code in not-text-exit, and the reason,
# when it is not. Any other exit means it could not be checked, and callers must stop.
set -euo pipefail
f="${1:?file}"
not_text="$(cat "$(dirname "$0")/not-text-exit")"
if [ -L "$f" ] || [ ! -f "$f" ]; then echo "not a regular file"; exit "$not_text"; fi
if [ "$(tr -d '\000' < "$f" | wc -c)" -ne "$(stat -c %s -- "$f")" ]; then echo "NUL bytes"; exit "$not_text"; fi
rc=0; node "$(dirname "$0")/valid-utf8.mjs" "$f" || rc=$?
if [ "$rc" = "$not_text" ]; then echo "not valid UTF-8"; exit "$not_text"; fi
if [ "$rc" != 0 ]; then echo "cannot check: the UTF-8 validator exited $rc"; exit 2; fi
