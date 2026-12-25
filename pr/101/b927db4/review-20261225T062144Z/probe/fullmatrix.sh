#!/usr/bin/env bash
# fullmatrix.sh : each job, succeeding and failing with its own status, under each temporary-folder mode, head vs main
S=<S>
cd "$S/probe"
port() { awk -v n="$1" '$1 == n {print $2}' ports.txt; }
DSN="http://<marker>@127.0.0.1:$(port accept)/42"
umask 077; mkdir -p "$S/creds"
printf '%s\n' "R2_ENDPOINT=https://127.0.0.1:$(port r2)" 'R2_BUCKET=<marker>' 'R2_ACCESS_KEY_ID=<marker>' 'R2_SECRET_ACCESS_KEY=<marker>' >"$S/creds/r2-ok.env"
echo status:200 >r2.mode
reqs() { ls accept-req-*.raw 2>/dev/null | wc -l; }
norm() { sed -E "s#$S/probe/runs/[^/ ]*#<run>#g; s/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/g; s/\([0-9]+ bytes\)/(<n> bytes)/; s#tmp\.[A-Za-z0-9]+#tmp.X#g" "$1"; }
one() {
  local case=$1 ref=$2 mode=$3
  local run=$S/probe/runs/f-$case-$ref-$mode
  rm -rf "$run"; mkdir -p "$run/tmp" "$run/bin" "$run/b"
  bash mkcheckout.sh "$run/co" "$ref" >/dev/null
  printf 'ADMIN_EMAIL=a@example.com\nSENTRY_DSN=%s\n' "$DSN" >"$run/envfile"
  cat >"$run/bin/mktemp" <<EOF
#!/usr/bin/env bash
n=\$(( \$(cat "$run/mktemp.count" 2>/dev/null || echo 0) + 1 )); echo "\$n" >"$run/mktemp.count"
case "$mode:\$n" in
  devfull-log:1 | devfull-all:*) f="$run<tmp>\$n"; ln -s /dev/full "\$f"; echo "\$f" ;;
  *) exec /usr/bin/mktemp "\$@" ;;
esac
EOF
  chmod +x "$run/bin/mktemp"
  local tmp=$run/tmp limit=
  [[ $mode == notmp ]] && tmp=$run/no-such-folder
  [[ $mode == ulimit ]] && limit=1
  local job vars=()
  case $case in
    cleanup-ok) job=cleanup; vars=(PROBE_RUN_STDERR='Container x-api-run-1 Creating' PROBE_RUN_STDOUT='{"event":"sandbox_cleanup","deleted":0}') ;;
    cleanup-fail3) job=cleanup; vars=(PROBE_RUN_STATUS=3 PROBE_RUN_STDERR='Container x-api-run-1 Creating\n{"event":"sandbox_cleanup_failed"}') ;;
    reset-ok) job=reset; vars=(PROBE_RUN_STDERR='Container x-api-run-1 Creating' PROBE_RUN_STDOUT='Seeded profile prod') ;;
    reset-fail3) job=reset; vars=(PROBE_RUN_STATUS=3 PROBE_RUN_STDERR='Container x-api-run-1 Creating\nError: seed failed') ;;
    reset-noemail) job=reset; printf 'SENTRY_DSN=%s\n' "$DSN" >"$run/envfile" ;;
    backup-ok) job=backup; vars=(POKE_R2_CREDENTIALS="$S/creds/r2-ok.env" CURL_CA_BUNDLE="$S/probe/r2.crt") ;;
    backup-nocreds) job=backup ;;
  esac
  local cmd
  if [[ $ref == main && $job == backup ]]; then cmd=(bash "$run/co/infra/backup.sh"); else cmd=(bash "$run/co/infra/systemd/poke-life-job.sh" "$job"); fi
  local n0; n0=$(reqs)
  mkfifo "$run/o" "$run/e"
  cat "$run/o" >"$run/stdout" & local c1=$!
  cat "$run/e" >"$run/stderr" & local c2=$!
  ( [[ -n $limit ]] && { trap '' XFSZ; ulimit -f 0; }
    exec env -i PATH="$run/bin:$PATH" HOME="$run" TMPDIR="$tmp" PROBE_ENVFILE="$run/envfile" PROBE_CALLS="$run/calls" POKE_BACKUP_DIR="$run/b" "${vars[@]}" "${cmd[@]}" ) >"$run/o" 2>"$run/e"
  local st=$?
  wait "$c1" "$c2"
  sleep 0.2
  local n1; n1=$(reqs) sizes=
  local f
  for f in $(ls -t accept-req-*.raw 2>/dev/null | head -n $((n1 - n0))); do
    sizes+="$(node -e 'const r=require("fs").readFileSync(process.argv[1]);const i=r.indexOf("\r\n\r\n");process.stdout.write(String(r.length-i-4))' "$f") "
    grep -q '"last_line"' "$f" && sizes+="(last_line) "
  done
  norm "$run/stdout" >"$run/stdout.n"; norm "$run/stderr" >"$run/stderr.n"
  printf '%-15s %-4s %-12s exit=%s requests=%s body-bytes=[%s] left-in-tmp=%s\n' "$case" "$ref" "$mode" "$st" "$((n1 - n0))" "${sizes% }" "$(find "$tmp" -maxdepth 1 -name 'tmp.*' 2>/dev/null | wc -l)"
  sed 's/^/      out| /' "$run/stdout.n"; sed 's/^/      err| /' "$run/stderr.n"
}
for mode in writable ulimit devfull-log devfull-all notmp; do
  echo "=== temporary folder: $mode"
  for case in cleanup-ok cleanup-fail3 reset-ok reset-fail3 reset-noemail backup-ok backup-nocreds; do
    one "$case" head "$mode"
    one "$case" main "$mode"
  done
done
