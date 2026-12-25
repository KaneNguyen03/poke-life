#!/usr/bin/env bash
# usage: livejob.sh <label> <job> [VAR=value ...]   (runs the clone's real job script on the rehearsal)
set -uo pipefail
S=<S>
label=$1 job=$2
shift 2
out=$S/probe/live/$label
rm -rf "$out"
mkdir -p "$out"
count() { cat "$S"/probe/*-req-*.raw 2>/dev/null | grep -c '^POST '; }
n0=$(count)
t0=$(date +%s.%N)
cd "$S/clone"
if [[ -n ${LIVE_SCRIPT-} ]]; then cmd=("$LIVE_SCRIPT"); else cmd=(infra/systemd/poke-life-job.sh "$job"); fi
env -i PATH="${LIVE_PATH:-$PATH}" HOME="$S/home" USER="$(id -un)" LANG=C.UTF-8 TMPDIR="$S/home/tmp" \
  MRKJOBENV=<marker> ADMIN_PASSWORD=<marker> "$@" \
  "${cmd[@]}" >"$out/stdout" 2>"$out/stderr"
status=$?
t1=$(date +%s.%N)
sleep 0.3
n1=$(count)
printf '%s: exit=%s secs=%.1f requests=%s load=%s\n' "$label" "$status" "$(awk "BEGIN{print $t1-$t0}")" "$((n1 - n0))" "$(cut -d' ' -f1 /proc/loadavg)"
sed 's/^/  stderr| /' "$out/stderr" | tail -${LIVE_TAIL:-6}
sed 's/^/  stdout| /' "$out/stdout" | tail -3
echo "  temp files left: $(find "$S/home/tmp" -maxdepth 1 -name 'tmp.*' | wc -l)"
