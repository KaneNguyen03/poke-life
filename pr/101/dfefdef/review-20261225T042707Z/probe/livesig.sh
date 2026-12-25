#!/usr/bin/env bash
# livesig.sh <label> <job> <seconds before signal|-> <signal> <group|pid> [VAR=value ...]
# Real job script on the rehearsal, started in its own session; optional signal after N s.
S=<S>
label=$1 job=$2 after=$3 sig=$4 target=$5
shift 5
out=$S/probe/live/$label
rm -rf "$out"; mkdir -p "$out"
count() { cat "$S"/probe/*-req-*.raw 2>/dev/null | grep -c '^POST '; }
n0=$(count)
cd "$S/clone"
setsid bash -c 'echo $$ >"$0/pid"; exec env -i PATH="$PATH" HOME="$1" USER="$(id -un)" LANG=C.UTF-8 TMPDIR="$1/tmp" QMKJOBENV=<marker> ADMIN_PASSWORD=<marker> "${@:3}" infra/systemd/poke-life-job.sh "$2" >"$0/stdout" 2>"$0/stderr"' \
  "$out" "$S/home" "$job" "$@" &
w=$!
for _ in $(seq 100); do [[ -s $out/pid ]] && break; sleep 0.05; done
pid=$(<"$out/pid")
t0=$(date +%s.%N)
ts=
if [[ $after != - ]]; then
  sleep "$after"
  ts=$(date +%s.%N)
  if [[ $target == group ]]; then kill -s "$sig" -- "-$pid"; else kill -s "$sig" "$pid"; fi
fi
wait "$w"
st=$?
te=$(date +%s.%N)
sleep 0.3
n1=$(count)
printf '%s: exit=%s total=%.1fs%s requests=%s load=%s\n' "$label" "$st" "$(awk "BEGIN{print $te-$t0}")" \
  "${ts:+ signal-to-end=$(awk "BEGIN{printf \"%.1f\", $te-$ts}")s}" "$((n1 - n0))" "$(cut -d' ' -f1 /proc/loadavg)"
sed 's/^/  stderr| /' "$out/stderr" | tail -4
echo "  temp files left: $(find "$S/home/tmp" -maxdepth 1 -name 'tmp.*' | wc -l); processes of the session left: $(pgrep -s "$pid" | wc -l)"
