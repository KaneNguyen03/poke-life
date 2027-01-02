#!/usr/bin/env bash
# run-log.sh: sourced by archive-review.sh and rebuild-run-logs.sh, never run on its own. The one
# place a workflow run's log is read from GitHub and made fit to keep.
#
# run_log <repo> <run> <dir> [<headers-file>] reads the run's log zip (gh api
# repos/<repo>/actions/runs/<run>/logs; gh follows GitHub's redirect to the file) into <dir>/zip and
# writes the text of each file of the zip, in the zip's order, each under a "==> <name> <==" line,
# to <dir>/log. With <headers-file>, gh is asked for the response's status line and headers too, and
# they go to that file (the error's body with them when GitHub refuses). Returns 0 when the zip was
# read (<dir>/log is empty when the zip holds no file), 4 when GitHub no longer has the log (a whole
# line of gh's message, any one, is "gh: <text> (HTTP 410)" or "gh: HTTP 410"), 5 when the zip cannot
# be read, and 1 on any other answer, gh's message in <dir>/err.
# keep_log (a filter) strips NUL bytes, drops invalid UTF-8 and masks a scope= value; mask_scope
# writes a scope= value after ?, & or ; as scope=masked.
mask_scope() { sed -E 's/([?&;]scope=)[^&#[:space:]"<>()]+/\1masked/g'; }
keep_log() { tr -d '\000' | { iconv -c -f UTF-8 -t UTF-8 || true; } | mask_scope; }
run_log() {
  local repo="$1" run="$2" dir="$3" headers="${4:-}"
  if gh api ${headers:+-i} "repos/$repo/actions/runs/$run/logs" > "$dir/zip" 2> "$dir/err"; then
    python3 -I -c '
import io, sys, zipfile
raw = open(sys.argv[1], "rb").read()
if sys.argv[2]:
    head, _, raw = raw.partition(b"\r\n\r\n")
    open(sys.argv[2], "wb").write(head + b"\n")
with zipfile.ZipFile(io.BytesIO(raw)) as z:
    for i in z.infolist():
        if not i.is_dir():
            data = z.read(i)
            sys.stdout.buffer.write(b"==> " + i.filename.encode() + b" <==\n" + data + (b"" if data.endswith(b"\n") else b"\n"))
' "$dir/zip" "$headers" > "$dir/log" || return 5
    return 0
  fi
  [ -z "$headers" ] || cp "$dir/zip" "$headers"
  if grep -qxE 'gh: (.* \(HTTP 410\)|HTTP 410)' "$dir/err"; then return 4; fi
  return 1
}
