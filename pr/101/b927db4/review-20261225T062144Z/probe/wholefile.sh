#!/usr/bin/env bash
# wholefile.sh : the report's whole-file check, in a UTF-8 locale with non-ASCII input, and with a file one byte short
S=<S>
cd "$S/probe"
DSN="http://<marker>@127.0.0.1:$(awk '$1=="accept"{print $2}' ports.txt)/42"
reqs() { ls accept-req-*.raw 2>/dev/null | wc -l; }
one() {
  local label=$1 bin=$2
  shift 2
  local run=$S/probe/runs/w-$label
  rm -rf "$run"; mkdir -p "$run/tmp" "$run/bin"
  bash mkcheckout.sh "$run/co" head >/dev/null
  printf 'ADMIN_EMAIL=a@example.com\nSENTRY_DSN=%s\n' "$DSN" >"$run/envfile"
  if [[ $bin == short-wc ]]; then
    printf '#!/usr/bin/env bash\nn=$(/usr/bin/wc "$@"); echo $((n - 1))\n' >"$run/bin/wc"; chmod +x "$run/bin/wc"
  fi
  mkdir -p "$run/co/infra/dữ-liệu-✓"
  local n0; n0=$(reqs)
  env -i PATH="$run/bin:$PATH" HOME="$run" TMPDIR="$run/tmp" PROBE_ENVFILE="$run/envfile" PROBE_CALLS=/dev/null "$@" \
    POKE_BACKUP_DIR="$run/co/infra/dữ-liệu-✓" bash "$run/co/infra/systemd/poke-life-job.sh" backup >"$run/stdout" 2>"$run/stderr"
  local st=$?
  sleep 0.2
  local n1; n1=$(reqs) ll=none
  if ((n1 > n0)); then
    local f; f=$(ls -t accept-req-*.raw | head -1); bash split.sh "$f"
    ll="$(grep -o '"last_line":"[^"]*"' "$f.body") body-bytes=$(stat -c %s "$f.body")"
  fi
  printf '%-24s exit=%s requests=%s %s left-in-tmp=%s\n' "$label" "$st" "$((n1 - n0))" "$ll" "$(ls "$run/tmp" | wc -l)"
  sed "s#$run#<run>#g; s/^/   err| /" "$run/stderr"
}
one utf8-locale none LANG=C.UTF-8 LC_ALL=C.UTF-8
one c-locale none
one short-by-one-byte short-wc LANG=C.UTF-8
