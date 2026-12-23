#!/usr/bin/env bash
# Plan PR 21a live steps, run from a scratch clone of the PR head with a throwaway infra/.env.
# Usage: steps.sh <log-dir> <phase>   (phase: build-good | deploy | teardown)
set -u
log=$1
phase=$2
image=ghcr.io/kanenguyen03/poke-life-api
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$log/$n.txt" )
login='{"email":"nobody@example.com","password":"not-the-password"}'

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

case $phase in
  build-good)
    step 00-env bash -c 'git rev-parse HEAD; node --version; npm --version; scripts/docker.sh version --format "docker {{.Server.Version}}"; scripts/docker.sh compose version' &&
    step 02-build-good scripts/docker.sh build --file apps/api/Dockerfile --tag "$image:local-good" .
    ;;
  reset)
    step 01-reset npm run db:reset
    ;;
  deploy)
    step 03-deploy-good infra/deploy.sh local-good &&
    step 04-readyz-good curl -s -w '\nhttp=%{http_code}\n' http://127.0.0.1:3000/api/v1/readyz &&
    step 05-current-good cat infra/.current &&
    step 06-build-bad scripts/docker.sh build --file infra/test/Dockerfile.unready --tag "$image:local-bad" infra/test
    step 07-deploy-bad infra/deploy.sh local-bad
    step 08-current-after-bad cat infra/.current
    step 09-inspect bash -c "scripts/docker.sh inspect --format 'container {{.Name}} runs {{.Config.Image}} id {{.Image}} state {{.State.Status}} health {{.State.Health.Status}}' poke-life-rehearsal-api-1; scripts/docker.sh image inspect --format '{{index .RepoTags 0}} id {{.Id}}' $image:local-good $image:local-bad"
    step 10-readyz-after-bad curl -s -w '\nhttp=%{http_code}\n' http://127.0.0.1:3000/api/v1/readyz
    step 11-client-ip-tunnel tunnel_logins
    step 12-client-ip-host host_logins
    ;;
  teardown)
    step 13-down scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml down --volumes --remove-orphans
    step 14-rmi scripts/docker.sh image rm "$image:local-bad" "$image:local-good"
    step 15-left bash -c "
      echo '-- containers of project poke-life-rehearsal:'; scripts/docker.sh ps -a --filter label=com.docker.compose.project=poke-life-rehearsal --format '{{.Names}}'
      for c in poke-life-rehearsal-api-1 poke-life-rehearsal-db-1 pr21a-rehearsal-client; do scripts/docker.sh container inspect --format '{{.Name}}' \$c 2>&1; done
      scripts/docker.sh network inspect --format '{{.Name}}' poke-life-rehearsal_default 2>&1
      scripts/docker.sh volume inspect --format '{{.Name}}' poke-life-rehearsal_pgdata 2>&1
      scripts/docker.sh image inspect --format '{{.Id}}' $image:local-good $image:local-bad 2>&1
      echo '-- listeners on :3000:'; ss -ltnH | awk '{print \$4}' | grep -E ':3000\$' || echo none
      echo '-- networks in 10.88.0.0/24:'; for n in \$(scripts/docker.sh network ls -q); do scripts/docker.sh network inspect --format '{{.Name}} {{range .IPAM.Config}}{{.Subnet}}{{end}}' \$n; done | grep '10\.88\.' || echo none"
    ;;
esac
