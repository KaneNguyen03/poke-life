#!/usr/bin/env bash
# is-text.sh <file>
#
# Exit 0 when the whole file is text: a regular file, not a symlink, with no NUL byte, that is
# valid UTF-8 from its first byte to its last. Exit 1, with the reason, when it is not; exit 2 when
# it cannot be checked (node missing or the validator failing), which callers must treat as fatal.
set -euo pipefail
f="${1:?file}"
if [ -L "$f" ] || [ ! -f "$f" ]; then echo "not a regular file"; exit 1; fi
if [ "$(tr -d '\000' < "$f" | wc -c)" -ne "$(stat -c %s -- "$f")" ]; then echo "NUL bytes"; exit 1; fi
rc=0; node "$(dirname "$0")/valid-utf8.mjs" "$f" || rc=$?
case "$rc" in
  0) ;;
  1) echo "not valid UTF-8"; exit 1 ;;
  *) echo "cannot check: the UTF-8 validator exited $rc"; exit 2 ;;
esac
