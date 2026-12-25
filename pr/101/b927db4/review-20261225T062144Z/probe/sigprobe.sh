#!/usr/bin/env bash
# usage: sigprobe.sh <label> <job> <listener|-> <signal> <group|pid> <wait-for: regex in stderr|calls, or seconds> [VAR=value ...]
set -uo pipefail
S=<S>
cd "$S/probe"
label=$1 job=$2 lis=$3 sig=$4 target=$5 waitfor=$6
shift 6
run=$S/probe/runs/$label
rm -rf "$run"
mkdir -p "$run"
bash mkcheckout.sh "$run/co" "${PROBE_REF:-head}" "${PROBE_TAG-v2.0.0}" >/dev/null
{
  echo "POSTGRES_PASSWORD=<marker>"
  echo "ADMIN_EMAIL=<marker>@example.com"
  if [[ $lis != - ]]; then echo "SENTRY_DSN=http://<marker>@127.0.0.1:$(awk -v n="$lis" '$1 == n {print $2}' ports.txt)/42"; fi
} >"$run/envfile"
count() { ls "$1"-req-*.raw 2>/dev/null | wc -l; }
n0=0
[[ $lis == - ]] || n0=$(count "$lis")
[[ -n ${PROBE_JOBCONTROL-} ]] && set -m
setsid --wait bash -c 'echo $$ > "$0/pid"; grep SigIgn /proc/$$/status | cut -f2 > "$0/sigint"; exec env -i PATH="$PATH" HOME="$0" TMPDIR="$0" PROBE_ENVFILE="$0/envfile" PROBE_CALLS="$0/calls" "${@:2}" bash "$0/co/infra/systemd/poke-life-job.sh" "$1" >"$0/stdout" 2>"$0/stderr"' \
  "$run" "$job" "$@" &
waiter=$!
for _ in $(seq 100); do [[ -s $run/pid ]] && break; sleep 0.05; done
pid=$(<"$run/pid")
t0=$(date +%s.%N)
if [[ $waitfor =~ ^[0-9.]+$ ]]; then
  sleep "$waitfor"
else
  for _ in $(seq 600); do grep -qE -- "$waitfor" "$run/stderr" "$run/calls" 2>/dev/null && break; sleep 0.05; done
fi
ts=$(date +%s.%N)
if [[ $target == group ]]; then kill -s "$sig" -- "-$pid"; else kill -s "$sig" "$pid"; fi
wait "$waiter"
status=$?
te=$(date +%s.%N)
n1=0
[[ $lis == - ]] || { sleep 0.3; n1=$(count "$lis"); }
printf '%s: %s to %s after %.1fs; exit=%s; TERM-to-end=%.1fs; requests=%s; load=%s\n' "$label" "$sig" "$target" \
  "$(awk "BEGIN{print $ts-$t0}")" "$status" "$(awk "BEGIN{print $te-$ts}")" "$((n1 - n0))" "$(cut -d' ' -f1 /proc/loadavg)"
sed 's/^/  stderr| /' "$run/stderr" | tail -4
echo "  sigign-INT-at-start=$(cat "$run/sigint" 2>/dev/null)"; echo "  temp files left: $(find "$run" -maxdepth 1 -name 'tmp.*' | wc -l); dumps: $(find "$run/.local" -name '*.dump' 2>/dev/null | wc -l); partial: $(find "$run/.local" -name '*.partial' 2>/dev/null | wc -l)"
echo "  processes of the run still alive: $(ps -eo args | grep -F "$run/" | grep -vc grep)"
