. <scratch>/work/lib.sh
world "$S/w5"; which="$1"
big() { # <run> <total bytes of the saved log> <lines|one>: written straight into the zip
 python3 -I -c 'import sys,zipfile
path,total,kind=sys.argv[1],int(sys.argv[2])-18,sys.argv[3]
with zipfile.ZipFile(path,"w",zipfile.ZIP_DEFLATED,compresslevel=1) as z, z.open("0_job.txt","w",force_zip64=True) as f:
    left=total; i=0
    if kind=="one":
        while left>1: n=min(left-1,1<<20); f.write(b"x"*n); left-=n
        f.write(b"\n")
    else:
        while left>0:
            b=b"".join(b"2026-12-30T10:%02d:%02d.%07dZ  ok %d - a test of module %d passed in %d ms\n"%(k//60%60,k%60,k%9999999,k,k%977,k*7%4001) for k in range(i,i+20000)); i+=20000
            if len(b)>=left: b=b[:left-1]+b"\n"
            f.write(b); left-=len(b)' "$W/api/repos_o_r_actions_runs_$1_logs" "$2" "$3"; }
L=104857600; echo "== $which load $(load) free $(df --output=avail -BM / | tail -1)"
seen() { for v in m h; do mkdir -p "$W/$v"; cp "$S/$v/scripts/qa/archive-review.sh" "$S/$v/scripts/qa/run-log.sh" "$W/$v/"
 printf '#!/bin/sh\ncd "$1" && stat -c "%%n %%s" run-*.log && for f in run-*.log; do sha256sum "$f"; [ $(stat -c %%s "$f") -gt 1000 ] || cat "$f"; done\necho "saved: $2"\n' > "$W/$v/save-log.sh"; chmod 700 "$W/$v/save-log.sh"; done; }
real() { # <head> <run>
 echo "$2" > "$W/runs"; fresh; mkdir -p "$W/r$1"; cp -r "$S/$1/scripts" "$W/r$1/"; mv "$W/r$1/scripts/qa/save-log.sh" "$W/r$1/scripts/qa/real-save-log.sh"
 printf '#!/bin/bash\nsha256sum "$1"/run-*.log | sed "s# .*/# #" >> "%s/handed"; stat -c "%%s" "$1"/run-*.log >> "%s/handed"\nexec "$(dirname "$0")/real-save-log.sh" "$@"\n' "$W" "$W" > "$W/r$1/scripts/qa/save-log.sh"; chmod 700 "$W/r$1/scripts/qa/save-log.sh"; : > "$W/handed"
 (ulimit -v 8388608; cd "$S/clone" && PATH="$W/bin:$PATH" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$R" exec nice -n 10 /usr/bin/time -f "%e s, largest process %M KB" timeout -k 5 600 "$W/r$1/scripts/qa/archive-review.sh" 9 7) 2>&1 | sed -E 's#/tmp/[^ ]*#<path>#g'
 echo "exit ${PIPESTATUS[0]}; holds [$(holds)]"; echo "handed: $(paste -sd' ' "$W/handed")"
 git -C "$R" cat-file -e "qa-logs:$DEST/run-$2.log" 2>/dev/null && echo "pushed: $(git -C "$R" show "qa-logs:$DEST/run-$2.log" | sha256sum) $(git -C "$R" cat-file -s "qa-logs:$DEST/run-$2.log")"; }
case $which in
 bytes) seen; big 1 $((L-1)) lines; big 2 $L lines; big 3 $((L+1)) lines
  for set in "1" "2" "3" "1 3" ; do for v in m h; do printf '%s\n' $set > "$W/runs"; fresh; echo "-- logs $set (1: under, 2: exact, 3: over) | $v"; run "$W/$v/archive-review.sh" 9 7 2>&1; echo "exit $?"; done; done ;;
 allover) seen; big 3 $((L+1)) lines; big 4 $((L+5000)) lines; for v in m h; do printf '3\n4\n' > "$W/runs"; fresh; echo "-- both over | $v"; run "$W/$v/archive-review.sh" 9 7 2>&1; echo "exit $?"; done ;;
 real) big 2 $L lines; real h 2 ;;
 one-m) big 2 $L one; real m 2 ;;
 one-h) big 2 $L one; real h 2 ;;
esac
echo "end load $(load) free $(df --output=avail -BM / | tail -1)"; rm -rf "$S/w5"
