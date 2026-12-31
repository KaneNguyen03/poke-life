#!/bin/bash
S=<scratch>
one() { # <label> <cut> <here>
 f=$(df --output=avail -BM / | tail -1 | tr -dc 0-9); [ "$f" -ge 5000 ] || { echo "DISK $f MB before $1: stopped"; exit 9; }
 l=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s)
 out="$(unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY; ulimit -v 8388608; cd $S/clone; TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid QA_HERE="$3" nice -n 10 timeout -k 5 600 bash "$S/work/$2" 2>&1)"; rc=$?
 awk '/^MARK/{if(a)printf "%.0f",$2-a; else a=$2}' <<<"$out" > "$S/work/marks"
 echo "## $1 | $2 | exit $rc | load $l | free $f MB | $(($(date +%s)-t0)) s | $(tail -1 <<<"$out")"; grep '^FAIL' <<<"$out" | cut -c1-420; }
