#!/usr/bin/env bash
# S4 live probes. Usage: s4.sh <signal> <tag> <when: wait|migrate> [second-signal]
# Starts infra/deploy.sh <tag> in its own session, waits for the moment, signals its process group,
# optionally signals again once the restore has started, then reports what runs and what .current holds.
set -u
sig=$1 tag=$2 when=$3 second=${4:-}
P=<scratch>
cd $P/clone || exit 1
D=scripts/docker.sh
out=$P/probe/s4-$sig-$tag-$when.out
state() { echo "  .current=$(cat infra/.current 2>/dev/null || echo '<none>') running=$($D inspect poke-life-rehearsal-api-1 --format '{{.Config.Image}} {{.State.Status}} {{.State.Health.Status}}' 2>&1 | sed 's#ghcr.io/kanenguyen03/poke-life-api:##') readyz=$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 127.0.0.1:3000/api/v1/readyz)"; }
(setsid env -u ANTHROPIC_DEFAULT_FABLE_MODEL -u ANTHROPIC_BASE_URL -u ANTHROPIC_DEFAULT_OPUS_MODEL -u ANTHROPIC_AUTH_TOKEN infra/deploy.sh "$tag" >"$out" 2>&1 &)
t=0
if [[ $when == wait ]]; then
  until $D inspect poke-life-rehearsal-api-1 --format '{{.Config.Image}}' 2>/dev/null | grep -q ":$tag\$" || [ $t -ge 120 ]; do sleep 1; t=$((t+1)); done
  sleep 3
else
  until [ -n "$($D ps -q --filter label=com.docker.compose.project=poke-life-rehearsal --filter label=com.docker.compose.oneoff=True)" ] || [ $t -ge 120 ]; do sleep 0.5; t=$((t+1)); done
  sleep 4
fi
pid=$(pgrep -f "^bash infra/deploy.sh $tag\$" | head -1)
[[ -n $pid && $(ps -o pgid= -p "$pid" | tr -d ' ') == "$pid" && $pid != "$(ps -o pgid= -p $$ | tr -d ' ')" ]] || { echo "no own process group found (pid=$pid)"; exit 1; }
echo "== $sig to the process group of infra/deploy.sh $tag during the $when"
state
kill -"$sig" -- -"$pid"
if [[ -n $second ]]; then
  until grep -q 'restoring' "$out" || ! kill -0 "$pid" 2>/dev/null; do sleep 0.2; done
  sleep 0
  echo "  restore started; sending $second to the group"
  kill -"$second" -- -"$pid" 2>/dev/null
fi
t=0; while kill -0 "$pid" 2>/dev/null && [ $t -lt 200 ]; do sleep 1; t=$((t+1)); done
kill -0 "$pid" 2>/dev/null && echo "  deploy.sh still running after 200 s" || echo "  deploy.sh ended ${t}s after the signal"
grep -E '^deploy:|P3009|P3018|Error' "$out" | sed 's/^/  said: /'
state
