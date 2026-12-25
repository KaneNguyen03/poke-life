#!/usr/bin/env bash
# copymatrix.sh : infra/backup.sh's copy against the HTTPS stand-in in each answer mode, head and main
S=<S>
cd "$S/probe"
r2=$(awk '$1=="r2"{print $2}' ports.txt)
second=$(awk '$1=="second"{print $2}' ports.txt)
umask 077
mkdir -p "$S/creds"
printf '%s\n' "R2_ENDPOINT=https://127.0.0.1:$r2" 'R2_BUCKET=<marker>' 'R2_ACCESS_KEY_ID=<marker>' 'R2_SECRET_ACCESS_KEY=<marker>' 'R2_COPY_DEADLINE_SECONDS=6' >"$S/creds/r2-copy.env"
for mode in status:200 status:204 "status:301:http://127.0.0.1:$second/moved" "status:307:https://127.0.0.1:$second/moved" status:400 status:403 status:500 close hang big continue; do
  for ref in main head; do
    run=$S/probe/runs/copy-$ref-${mode%%:http*}
    run=${run//:/-}
    rm -rf "$run"; mkdir -p "$run/b"
    bash mkcheckout.sh "$run/co" "$ref" >/dev/null
    : >"$run/envfile"
    head -c 3000000 /dev/urandom >"$run/dumpbytes"   # a dump over 1 MB, so curl sends Expect: 100-continue
    printf '%s\n' "$mode" >r2.mode
    n2=$(ls second-req-*.raw 2>/dev/null | wc -l)
    t0=$(date +%s.%N)
    env -i PATH="$PATH" HOME="$run" TMPDIR="$run" PROBE_ENVFILE="$run/envfile" PROBE_CALLS="$run/calls" \
      PROBE_DUMP_FILE="$run/dumpbytes" POKE_BACKUP_DIR="$run/b" POKE_R2_CREDENTIALS="$S/creds/r2-copy.env" CURL_CA_BUNDLE="$S/probe/r2.crt" \
      bash "$run/co/infra/backup.sh" >"$run/stdout" 2>"$run/stderr"
    st=$?
    secs=$(awk "BEGIN{printf \"%.1f\", $(date +%s.%N)-$t0}")
    n2b=$(ls second-req-*.raw 2>/dev/null | wc -l)
    body=$(cat "$run/stdout" "$run/stderr" "$run"/b/* 2>/dev/null | grep -c -a 'answer-body')
    keys=$(cat "$run/stdout" "$run/stderr" | grep -c -a -E '<marker>|<marker>|Authorization|Signature=')
    files=$(ls "$run/b" | sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/' | tr '\n' ' ')
    last=$(tail -n 1 "$run/stderr" "$run/stdout" 2>/dev/null | grep -v '^==>' | grep -v '^$' | tail -n 1 | sed -E "s#$run#<run>#g; s/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/g; s/127.0.0.1 port [0-9]+/127.0.0.1 port <port>/")
    printf '%-14s %-4s exit=%s secs=%s second-listener+%s answer-body-lines=%s key-lines=%s stdout-lines=%s files=[%s] load=%s\n   last: %s\n' \
      "${mode%%:http*}" "$ref" "$st" "$secs" "$((n2b - n2))" "$body" "$keys" "$(wc -l <"$run/stdout")" "$files" "$(cut -d' ' -f1 /proc/loadavg)" "${last:0:230}"
  done
done
echo "--- stand-in log (expect headers):"
cut -d' ' -f2,3,6,7 r2.log | sort | uniq -c
