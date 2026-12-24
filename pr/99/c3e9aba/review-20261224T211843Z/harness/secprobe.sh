#!/usr/bin/env bash
# Item 8: refuse_published_secrets of the head (or of main with MAIN=1) against .env forms.
# Never prints a value: it reports the exit status, the deploy: line, and how many times the
# published value, its trimmed form, or the throwaway value appear in the output (expected 0).
set -u
clone=<scratch>/clone
work=$(mktemp -d <scratch>/sec.XXXX)
for f in infra/deploy.sh infra/compose.prod.yml infra/cloudflared/config.yml apps/api/src/modules/config/config.test.ts; do
  mkdir -p "$work/$(dirname "$f")"
  cp "$clone/$f" "$work/$f"
done
[[ ${MAIN-} == 1 ]] && git -C "$clone" show origin/main:infra/deploy.sh > "$work/infra/deploy.sh"
mkdir -p "$work/scripts"
cat > "$work/scripts/docker.sh" <<EOF
#!/usr/bin/env bash
printf '%s\n' "\$*" >> "\$0.calls"
[[ \$* == *" config --environment" ]] && exec $clone/scripts/docker.sh "\$@"
exit 0
EOF
chmod 755 "$work/scripts/docker.sh"
git -C "$work" init -q && git -C "$work" add .
pub=$(sed -n "s/.*JWT_SECRET: '\([^']*\)'.*/\1/p" "$work/apps/api/src/modules/config/config.test.ts" | head -1)
rnd() { openssl rand -hex 32; }
thr=$(rnd)
probe() {
  local label=$1 body=$2
  printf '%s' "$body" > "$work/infra/.env"
  rm -f "$work/scripts/docker.sh.calls" "$work/infra/.current"
  out=$(cd "$work" && env -u JWT_SECRET -u POSTGRES_PASSWORD -u TUNNEL_TOKEN -u ANTHROPIC_API_KEY bash infra/deploy.sh local-secprobe 2>&1)
  st=$?
  started=$(grep -vc 'config --environment' "$work/scripts/docker.sh.calls" 2>/dev/null)
  printf '%-58s exit=%s started_compose_steps=%s pub_in_output=%s thr_in_output=%s line=[%s]\n' "$label" "$st" "${started:-0}" \
    "$(grep -cF -- "$pub" <<<"$out")" "$(grep -cF -- "$thr" <<<"$out")" "$(grep -m1 '^deploy:' <<<"$out")"
}
base="POSTGRES_PASSWORD=$(rnd)
TUNNEL_TOKEN=$(rnd)
"
probe 'random values (control)' "${base}JWT_SECRET=$thr
ANTHROPIC_API_KEY=
"
probe 'ANTHROPIC_API_KEY="  <published>  "' "${base}JWT_SECRET=$thr
ANTHROPIC_API_KEY=\"  $pub  \"
"
probe 'JWT_SECRET="<published>   " (right pad)' "${base}JWT_SECRET=\"$pub   \"
"
probe 'JWT_SECRET="<TAB><published>" (tab pad)' "${base}JWT_SECRET=\"	$pub\"
"
probe 'JWT_SECRET= (empty)' "${base}JWT_SECRET=
"
probe 'JWT_SECRET="   " (spaces only)' "${base}JWT_SECRET=\"   \"
"
probe 'ANTHROPIC_API_KEY="   " (spaces only)' "${base}JWT_SECRET=$thr
ANTHROPIC_API_KEY=\"   \"
"
probe 'JWT_SECRET="<published>\nx" (multi-line, first)' "${base}JWT_SECRET=\"$pub\\nx\"
"
probe 'JWT_SECRET="x\n<published>" (multi-line, second)' "${base}JWT_SECRET=\"x\\n$pub\"
"
probe 'JWT_SECRET="  <thr>  " (padded throwaway)' "${base}JWT_SECRET=\"  $thr  \"
"
probe 'malformed: JWT_SECRET="<thr> (unclosed quote)' "${base}JWT_SECRET=\"$thr
ANTHROPIC_API_KEY=
"
echo "--- the runbook's command on that malformed file: config --quiet (output counted, not shown)"
qout=$(cd "$work" && $clone/scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml config --quiet 2>&1)
echo "config --quiet exit=$? thr_in_output=$(grep -cF -- "$thr" <<<"$qout") pub_in_output=$(grep -cF -- "$pub" <<<"$qout") shape=[$(sed -E -e "s#$work#<work>#g" -e 's/(line [0-9]+:).*/\1 <rest cut>/' <<<"$qout" | grep -v "$thr" | head -2 | tr '\n' ' ')]"
rm -rf "$work"
