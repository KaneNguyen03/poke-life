#!/usr/bin/env bash
# usage: jobrun.sh <label> <head|main> <job> <dsn|-> [VAR=value ...]
# Runs the job script of a stand-in checkout, prints status, time, stderr, and requests received.
set -uo pipefail
S=<S>
label=$1 ref=$2 job=$3 dsn=$4
shift 4
run=$S/probe/runs/$label
rm -rf "$run"
mkdir -p "$run"
bash "$S/probe/mkcheckout.sh" "$run/co" "$ref" "${PROBE_TAG-v2.0.0}"
{
  echo "POSTGRES_PASSWORD=<marker>"
  echo "JWT_SECRET=<marker>"
  echo "TUNNEL_TOKEN=<marker>"
  echo "ANTHROPIC_API_KEY=<marker>"
  echo "ADMIN_EMAIL=<marker>@example.com"
  echo "AI_MONTHLY_BUDGET_USD=5"
  [[ $dsn == - ]] || echo "SENTRY_DSN=$dsn"
  echo "QMKJOBENV_NAME=<marker>"
} >"$run/envfile"
t0=$(date +%s.%N)
env -i PATH="${PROBE_PATH:-$PATH}" HOME="${PROBE_HOME:-$run}" TMPDIR="${PROBE_TMPDIR:-$run}" \
  PROBE_ENVFILE="$run/envfile" PROBE_CALLS="$run/calls" "$@" \
  bash "$run/co/infra/systemd/poke-life-job.sh" "$job" >"$run/stdout" 2>"$run/stderr"
status=$?
t1=$(date +%s.%N)
printf '%s: exit=%s secs=%.1f load=%s\n' "$label" "$status" "$(awk "BEGIN{print $t1-$t0}")" "$(cut -d' ' -f1 /proc/loadavg)"
sed 's/^/  stderr| /' "$run/stderr"
sed 's/^/  stdout| /' "$run/stdout"
left=$(find "$run" -maxdepth 1 -name 'tmp.*' | wc -l)
echo "  temp files left in TMPDIR: $left"
