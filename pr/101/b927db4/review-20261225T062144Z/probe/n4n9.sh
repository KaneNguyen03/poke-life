#!/usr/bin/env bash
# n4n9.sh : jobs with a temporary folder that is missing, not writable or full (write limit), and with an empty infra/.current
S=<S>
cd "$S/probe"
port() { awk -v n="$1" '$1 == n {print $2}' ports.txt; }
DSN="http://<marker>@127.0.0.1:$(port accept)/42"
reqs() { ls accept-req-*.raw 2>/dev/null | wc -l; }
# one run: label ref script-kind job tmpmode tag [VAR=value ...]
one() {
  local label=$1 ref=$2 kind=$3 job=$4 tmpmode=$5 tag=$6
  shift 6
  local run=$S/probe/runs/n4-$label-$ref
  rm -rf "$run"; mkdir -p "$run/ro"
  bash mkcheckout.sh "$run/co" "$ref" "$tag" >/dev/null
  printf 'ADMIN_EMAIL=a@example.com\nSENTRY_DSN=%s\n' "$DSN" >"$run/envfile"
  local tmp=$run limit=
  case $tmpmode in
    missing) tmp=$run/no-such-folder ;;
    readonly) tmp=$run/ro; chmod 500 "$run/ro" ;;
    full) limit=0 ;;
  esac
  local cmd
  if [[ $kind == job ]]; then cmd="bash $run/co/infra/systemd/poke-life-job.sh $job"; else cmd="bash $run/co/infra/backup.sh"; fi
  local n0; n0=$(reqs)
  # both streams through one pipe, as the journal gets them; the pipe's reader is outside the write limit
  ( [[ -n $limit ]] && { trap '' XFSZ; ulimit -f 0; }
    exec env -i PATH="$PATH" HOME="$run" TMPDIR="$tmp" PROBE_ENVFILE="$run/envfile" PROBE_CALLS=/dev/null POKE_BACKUP_DIR="$S/probe/runs/n4-backups-$label-$ref" "$@" $cmd 2>&1
    ) | cat >"$run/journal"
  local st=${PIPESTATUS[0]}
  sleep 0.3
  local n1; n1=$(reqs)
  local ll=none
  if ((n1 > n0)); then
    local f; f=$(ls -t accept-req-*.raw | head -1)
    bash split.sh "$f"
    ll=$(grep -o '"last_line":"[^"]*"' "$f.body" | cut -c1-90); [[ -n $ll ]] || ll='(no last_line)'
  fi
  printf '%-34s %-4s exit=%s requests=%s last_line=%s left-in-tmp=%s\n' "$label" "$ref" "$st" "$((n1 - n0))" "$ll" "$(find "$tmp" -maxdepth 1 -name 'tmp.*' 2>/dev/null | wc -l)"
  sed -E "s#$S/probe/runs/[^ /]*#<run>#g; s/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/g; s/^/    | /" "$run/journal"
  chmod 700 "$run/ro" 2>/dev/null
}
for tm in missing readonly full; do
  echo "=== temporary folder $tm"
  one "cleanup-ok-$tm" head job cleanup "$tm" v2.0.0 PROBE_RUN_STDERR='Container x-api-run-1 Creating' PROBE_RUN_STDOUT='{"event":"sandbox_cleanup","deleted":0}'
  one "cleanup-ok-$tm" main job cleanup "$tm" v2.0.0 PROBE_RUN_STDERR='Container x-api-run-1 Creating' PROBE_RUN_STDOUT='{"event":"sandbox_cleanup","deleted":0}'
  one "cleanup-fails-$tm" head job cleanup "$tm" v2.0.0 PROBE_RUN_STATUS=1 PROBE_RUN_STDERR='{"event":"sandbox_cleanup_failed"}'
  one "reset-ok-$tm" head job reset "$tm" v2.0.0 PROBE_RUN_STDERR='Container x-api-run-1 Creating' PROBE_RUN_STDOUT='Seeded profile prod'
  one "reset-ok-$tm" main job reset "$tm" v2.0.0 PROBE_RUN_STDERR='Container x-api-run-1 Creating' PROBE_RUN_STDOUT='Seeded profile prod'
  one "backup-nocreds-$tm" head job backup "$tm" v2.0.0
  one "backup-nocreds-$tm" main backupsh - "$tm" v2.0.0
done
echo "=== empty infra/.current"
for j in backup cleanup reset; do one "empty-current-$j" head job $j normal ""; done
one "empty-current-backup" main backupsh - normal ""
echo "=== the copy's 3xx through the job: what the report carries"
printf 'status:301:http://127.0.0.1:%s/moved\n' "$(port second)" >r2.mode
one "copy-301" head job backup normal v2.0.0 POKE_R2_CREDENTIALS="$S/creds/r2-copy.env" CURL_CA_BUNDLE="$S/probe/r2.crt"
