#!/usr/bin/env bash
# Item 5: a network made by main's compose file, then a deploy of the head's; then runbook 3's paragraph.
set -u
cd <scratch>/clone || exit 1
D=scripts/docker.sh
C=(scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml)
st() {
  echo "  readyz=$(curl -s -o /dev/null -m 5 -w '%{http_code}' 127.0.0.1:3000/api/v1/readyz) .current=$(cat infra/.current 2>/dev/null)"
  echo "  network: $($D network inspect poke-life-rehearsal_default -f '{{json .IPAM.Config}}' 2>&1)"
  for c in $($D ps -a --filter label=com.docker.compose.project=poke-life-rehearsal --format '{{.Names}}'); do
    echo "  $c: $($D inspect -f '{{.Config.Image}} {{.State.Status}} {{range $n, $v := .NetworkSettings.Networks}}{{$n}} {{$v.IPAddress}} dns={{$v.DNSNames}}{{end}}' "$c" | sed 's#ghcr.io/kanenguyen03/poke-life-api:##')"
  done
}
echo "== $(date -u +%T) marker row in the database"
"${C[@]}" exec -T db psql -U poke -d poke -qtA -c "CREATE TABLE IF NOT EXISTS qa99_marker(x int); INSERT INTO qa99_marker VALUES (99); SELECT count(*) FROM qa99_marker;"
echo "== $(date -u +%T) compose down (the volume stays), head's file"
"${C[@]}" down 2>&1 | tail -3
echo "== $(date -u +%T) main's infra/compose.prod.yml, then infra/deploy.sh local-qa99-good (head's script)"
git show origin/main:infra/compose.prod.yml > infra/compose.prod.yml
git diff --stat
infra/deploy.sh local-qa99-good > <scratch>/harness/net-a.out 2>&1; echo "  exit=$? last=[$(tail -1 <scratch>/harness/net-a.out)]"
st
echo "== $(date -u +%T) the head's infra/compose.prod.yml back"
git checkout -- infra/compose.prod.yml && git diff --quiet HEAD && echo "  clone matches head"
echo "== $(date -u +%T) runbook check BEFORE the deploy: scripts/docker.sh network inspect <project>_default -f '{{json .IPAM.Config}}'"
$D network inspect poke-life-rehearsal_default -f '{{json .IPAM.Config}}'; echo "  exit=$?"
echo "== $(date -u +%T) infra/deploy.sh local-qa99-good with the head's file, no down first"
s=$(date +%s)
infra/deploy.sh local-qa99-good > <scratch>/harness/net-b.out 2>&1; e=$?
grep -vE 'Container .* (Running|Waiting|Healthy|Creat|Start|Recreat|Stopp|Remov)' <scratch>/harness/net-b.out | sed 's/^/  | /' | tail -25
echo "  exit=$e after $(( $(date +%s) - s )) s; last line=[$(tail -1 <scratch>/harness/net-b.out)]"
st
echo "== $(date -u +%T) runbook check AFTER that deploy"
$D network inspect poke-life-rehearsal_default -f '{{json .IPAM.Config}}'; echo "  exit=$?"
echo "== $(date -u +%T) runbook: compose down, then a deploy"
"${C[@]}" down 2>&1 | tail -4
infra/deploy.sh local-qa99-good > <scratch>/harness/net-c.out 2>&1; echo "  exit=$? last=[$(tail -1 <scratch>/harness/net-c.out)]"
st
"${C[@]}" exec -T db psql -U poke -d poke -qtA -c "SELECT 'marker rows', count(*) FROM qa99_marker;"
echo "== $(date -u +%T) runbook check when Docker is not reachable (DOCKER_HOST at a socket that does not exist)"
DOCKER_HOST=unix://<scratch>/no-docker.sock $D network inspect poke-life-rehearsal_default -f '{{json .IPAM.Config}}'; echo "  exit=$?"
echo "== $(date -u +%T) runbook check for a network that does not exist"
$D network inspect qa99-absent_default -f '{{json .IPAM.Config}}'; echo "  exit=$?"
