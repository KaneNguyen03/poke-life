#!/usr/bin/env bash
# Plan PR 21a live steps, plus QA S2 (ps during a migration) and QA S4 (SIGHUP during the wait).
# Run from a scratch clone of the PR head with a throwaway infra/.env.
# Usage: steps.sh <log-dir> <secret-dir> <phase>   (phase: build-good | reset | deploy | teardown)
set -u
log=$1
secret=$2
phase=$3
here=$(cd "$(dirname "$0")" && pwd)
image=ghcr.io/kanenguyen03/poke-life-api
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$log/$n.txt" )
login='{"email":"nobody@example.com","password":"not-the-password"}'
state() {
  echo "infra/.current=$(cat infra/.current 2>/dev/null || echo none)"
  scripts/docker.sh inspect --format 'container {{.Name}} runs {{.Config.Image}} state {{.State.Status}} health {{.State.Health.Status}}' poke-life-rehearsal-api-1
  curl -s -o /dev/null -w 'readyz %{http_code}\n' http://127.0.0.1:3000/api/v1/readyz
}

deploy_sampled() {
  rm -f "$secret/stop"
  node "$here/ps-sampler.mjs" "$secret/pw" "$secret/stop" "$log/02c-ps-during-deploy.txt" &
  local sampler=$!
  infra/deploy.sh local-good
  local s=$?
  touch "$secret/stop"
  wait "$sampler"
  return "$s"
}

host_logins() {
  for i in $(seq 11); do
    curl -s -o /dev/null -w "host request $i, CF-Connecting-IP 198.51.100.1: %{http_code}\n" \
      -H 'CF-Connecting-IP: 198.51.100.1' -H 'content-type: application/json' -d "$login" \
      http://127.0.0.1:3000/api/v1/auth/login
  done
}

tunnel_logins() {
  scripts/docker.sh run --rm --name pr21a-rehearsal-client --network poke-life-rehearsal_default \
    --ip 10.88.0.10 --entrypoint node "$image:local-good" --input-type=module -e "
      const ips = [...Array(11).fill('198.51.100.1'), '198.51.100.2'];
      for (const [i, ip] of ips.entries()) {
        const r = await fetch('http://api:3000/api/v1/auth/login', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
          body: '$login',
        });
        console.log('from 10.88.0.10, request ' + (i + 1) + ', CF-Connecting-IP ' + ip + ': ' + r.status);
      }"
}

sighup_probe() {
  rm -f "$secret/deploy.pid"
  setsid bash -c 'echo $$ > "$1"; exec infra/deploy.sh local-bad' _ "$secret/deploy.pid" > "$log/13-sighup-deploy-output.txt" 2>&1 &
  for _ in $(seq 600); do
    [[ $(scripts/docker.sh inspect --format '{{.Config.Image}}' poke-life-rehearsal-api-1 2>/dev/null) == "$image:local-bad" ]] && break
    sleep 0.2
  done
  local pid; pid=$(cat "$secret/deploy.pid")
  echo "deploy.sh pid $pid, process group $(ps -o pgid= -p "$pid" | tr -d ' '), this shell's group $(ps -o pgid= -p $$ | tr -d ' ')"
  echo "before the signal:"; state
  sleep 3
  echo "SIGHUP to process group $pid at $(date -u +%H:%M:%S)"
  kill -HUP -- "-$pid"
  local start=$SECONDS
  while kill -0 "$pid" 2>/dev/null; do sleep 0.5; done
  echo "deploy.sh ended $((SECONDS - start)) s after the signal"
  echo "-- its output:"; cat "$log/13-sighup-deploy-output.txt"
  echo "-- after:"; state
}

case $phase in
  build-good)
    step 00-env bash -c 'git rev-parse HEAD; node --version; npm --version; scripts/docker.sh version --format "docker {{.Server.Version}}"; scripts/docker.sh compose version' &&
    step 01-build-good scripts/docker.sh build --file apps/api/Dockerfile --tag "$image:local-good" .
    ;;
  reset)
    step 02-reset npm run db:reset
    ;;
  deploy)
    step 02b-deploy-good-sampled deploy_sampled &&
    step 03-step1-checks state &&
    step 04-build-bad scripts/docker.sh build --file infra/test/Dockerfile.unready --tag "$image:local-bad" infra/test
    step 05-step2-deploy-bad infra/deploy.sh local-bad
    step 06-step2-checks bash -c "$(declare -f state); state; scripts/docker.sh image inspect --format '{{index .RepoTags 0}} id {{.Id}}' $image:local-good $image:local-bad; scripts/docker.sh inspect --format 'container image id {{.Image}}' poke-life-rehearsal-api-1"
    step 07-step3-client-ip-tunnel tunnel_logins
    step 08-step3-client-ip-host host_logins
    step 09-ps-api-running bash -c "ps -eww -o args= | grep -c -F -f '$secret/pw' || true"
    step 12-sighup-probe sighup_probe
    ;;
  teardown)
    step 14-down scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml down --volumes --remove-orphans
    step 15-rmi scripts/docker.sh image rm "$image:local-bad" "$image:local-good"
    step 16-left bash -c "
      echo '-- containers of project poke-life-rehearsal:'; scripts/docker.sh ps -a --filter label=com.docker.compose.project=poke-life-rehearsal --format '{{.Names}}'
      for c in poke-life-rehearsal-api-1 poke-life-rehearsal-db-1 pr21a-rehearsal-client; do scripts/docker.sh container inspect --format '{{.Name}}' \$c 2>&1; done
      scripts/docker.sh network inspect --format '{{.Name}}' poke-life-rehearsal_default 2>&1
      scripts/docker.sh volume inspect --format '{{.Name}}' poke-life-rehearsal_pgdata 2>&1
      scripts/docker.sh image inspect --format '{{.Id}}' $image:local-good $image:local-bad 2>&1
      echo '-- listeners on :3000:'; ss -ltnH | awk '{print \$4}' | grep -E ':3000\$' || echo none
      echo '-- networks in 10.88.0.0/24:'; for n in \$(scripts/docker.sh network ls -q); do scripts/docker.sh network inspect --format '{{.Name}} {{range .IPAM.Config}}{{.Subnet}}{{end}}' \$n; done | grep '10\.88\.' || echo none"
    ;;
esac
