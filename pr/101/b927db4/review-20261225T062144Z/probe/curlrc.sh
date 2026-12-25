#!/usr/bin/env bash
# curlrc.sh : a hostile curl configuration under HOME, CURL_HOME and XDG_CONFIG_HOME, for the job's report and the backup's copy
S=<S>
cd "$S/probe"
port() { awk -v n="$1" '$1 == n {print $2}' ports.txt; }
r2=$(port r2)
umask 077
printf '%s\n' "R2_ENDPOINT=https://127.0.0.1:$r2" 'R2_BUCKET=<marker>' 'R2_ACCESS_KEY_ID=<marker>' 'R2_SECRET_ACCESS_KEY=<marker>' 'R2_COPY_DEADLINE_SECONDS=6' >"$S/creds/r2-copy.env"
for ref in head main; do
  for where in HOME CURL_HOME XDG_CONFIG_HOME; do
    for call in report copy; do
      run=$S/probe/runs/curlrc-$ref-$where-$call
      rm -rf "$run"; mkdir -p "$run/home" "$run/cfg" "$run/b"
      case $where in
        HOME) rc=$run/home/.curlrc; extra=() ;;
        CURL_HOME) rc=$run/cfg/.curlrc; extra=(CURL_HOME="$run/cfg") ;;
        XDG_CONFIG_HOME) rc=$run/cfg/${XDGNAME:-curlrc}; extra=(XDG_CONFIG_HOME="$run/cfg") ;;
      esac
      printf 'location\ntrace-ascii = %s/trace.txt\n' "$run" >"$rc"
      bash mkcheckout.sh "$run/co" "$ref" >/dev/null
      if [[ $call == report ]]; then
        printf 'ADMIN_EMAIL=a@example.com\nSENTRY_DSN=http://<marker>@127.0.0.1:%s/42\n' "$(port redir)" >"$run/envfile"
        echo "status:500" >r2.mode
        creds=$run/none.env
      else
        : >"$run/envfile"
        echo "status:307:https://127.0.0.1:$r2/followed" >r2.mode
        creds=$S/creds/r2-copy.env
      fi
      n2=$(ls second-req-*.raw 2>/dev/null | wc -l); nr=$(grep -c followed r2.log 2>/dev/null)
      [[ $ref == main && $call == report ]] && { echo "$ref $where $call: n/a (main's job script has no report)"; continue; }
      if [[ $call == report ]]; then cmd=(bash "$run/co/infra/systemd/poke-life-job.sh" backup); else cmd=(bash "$run/co/infra/backup.sh"); fi
      env -i PATH="$PATH" HOME="$run/home" TMPDIR="$run" "${extra[@]}" PROBE_ENVFILE="$run/envfile" PROBE_CALLS="$run/calls" \
        POKE_BACKUP_DIR="$run/b" POKE_R2_CREDENTIALS="$creds" CURL_CA_BUNDLE="$S/probe/r2.crt" "${cmd[@]}" >"$run/stdout" 2>"$run/stderr"
      st=$?
      sleep 0.3
      n2b=$(ls second-req-*.raw 2>/dev/null | wc -l); nrb=$(grep -c followed r2.log 2>/dev/null)
      keyfiles=$(grep -rlF -e <marker> -e <marker> -e <marker> "$run" --exclude=envfile --exclude='*.env' 2>/dev/null | grep -v '/co/' | wc -l)
      printf '%s %s %s: exit=%s redirect-target-requests=%s followed-PUTs=%s trace-file=%s files-holding-a-key=%s last: %s\n' "$ref" "$where" "$call" "$st" \
        "$((n2b - n2))" "$((nrb - nr))" "$([[ -e $run/trace.txt ]] && echo yes || echo no)" "$keyfiles" \
        "$(tail -n 1 "$run/stderr" | sed -E "s#$run#<run>#g; s/[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z/<time>/g" | cut -c1-150)"
    done
  done
done
