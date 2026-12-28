#!/usr/bin/env bash
# crosscheck.sh <folder> <run>: filled log vs main's archive-review read of a fresh zip, and vs actions/jobs/<id>/logs
set -uo pipefail
S=<scratch> f="$1" run="$2" w="$S/xc/$run" R=KaneNguyen03/poke-life
rm -rf "$w"; mkdir -p "$w"
git -C "$S/scratch.git" show "qa-logs:$f/run-$run.log" > "$w/filled"
gh api "repos/$R/actions/runs/$run/logs" > "$w/zip" 2> "$w/err" || { echo "$run zip fetch failed: $(head -1 "$w/err")"; exit 1; }
# main's archive-review.sh read, verbatim from origin/main
python3 -I -c '
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    for i in z.infolist():
        if not i.is_dir():
            data = z.read(i)
            sys.stdout.buffer.write(b"==> " + i.filename.encode() + b" <==\n" + data + (b"" if data.endswith(b"\n") else b"\n"))
' "$w/zip" > "$w/log"
mask_scope() { sed -E 's/([?&;]scope=)[^&#[:space:]"<>()]+/\1masked/g'; }
tr -d '\000' < "$w/log" | { iconv -c -f UTF-8 -t UTF-8 || true; } | mask_scope > "$w/main"
cmp -s "$w/filled" "$w/main" && m=same || m=DIFFERENT
# another route: each top-level <n>_<job>.txt of the zip against actions/jobs/<id>/logs
gh api "repos/$R/actions/runs/$run/jobs?per_page=100" --jq '.jobs[] | "\(.id)\t\(.name)"' > "$w/jobs"
eq=0 tot=0
while IFS=$'\t' read -r jid jname; do
  tot=$((tot + 1))
  sleep 1
  gh api "repos/$R/actions/jobs/$jid/logs" > "$w/job-$jid" 2>/dev/null || { echo "  job $jid ($jname): no log"; continue; }
  hit=$(python3 -I -c '
import sys, zipfile
want = open(sys.argv[2], "rb").read()
with zipfile.ZipFile(sys.argv[1]) as z:
    print(sum(1 for i in z.infolist() if "/" not in i.filename and z.read(i) == want))
' "$w/zip" "$w/job-$jid")
  [ "$hit" -ge 1 ] && eq=$((eq + 1)) || echo "  job $jid ($jname): no equal top-level file"
done < "$w/jobs"
echo "$run ($f): filled $(stat -c %s "$w/filled") bytes; main's archive-review read: $m; jobs equal to a top-level zip file: $eq of $tot"
