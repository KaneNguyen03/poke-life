#!/usr/bin/env bash
# Each mutant: one perl substitution on infra/deploy.sh, then node --test infra/test/, then restore.
set -u
cd "$1"
f=infra/deploy.sh
run() {
  local id=$1 desc=$2 expr=$3
  cp "$f" <scratch>/deploy.sh.orig
  perl -0pi -e "$expr" "$f"
  if cmp -s "$f" <scratch>/deploy.sh.orig; then echo "$id | $desc | NOT APPLIED"; return; fi
  out=$(node --test infra/test/ 2>&1); s=$?
  fails=$(grep -E '^ℹ fail' <<<"$out" | awk '{print $3}')
  echo "$id | $desc | exit=$s fail=$fails | $([ $s -ne 0 ] && echo killed || echo SURVIVED)"
  cp <scratch>/deploy.sh.orig "$f"
}
run Q1 'refuse_published_secrets never called' 's/^refuse_published_secrets$/true/m'
run Q2 'ANTHROPIC_API_KEY not a secret' 's/ TUNNEL_TOKEN ANTHROPIC_API_KEY\)/ TUNNEL_TOKEN)/'
run Q3 'git grep error lets it through' 's/\*\) fail "cannot search/*) true; : "cannot search/'
run Q4 'value printed in the message' 's/fail "\$name is a value published/fail "\$name=\$value is a value published/'
run Q5 'environment value ignored' 's/ "\$\{!name:-\}"//'
run Q6 'empty values not skipped' 's/\[\[ -n \$value \]\] \|\| continue/:/'
run Q7 'first assignment wins, not last' 's/value=\$\{BASH_REMATCH\[2\]\}\n/value=\${BASH_REMATCH[2]}; break\n/'
run Q8 'no spaces allowed around =' 's/\[\[:space:\]\]\*=\[\[:space:\]\]\*/=/'
run Q9 'trailing whitespace kept' 's/^    value=\$\{value%"\$\{value##\*\[!\[:space:\]\]\}"\}\n//m'
run Q10 'export not recognised' 's/\(export\[\[:space:\]\]\+\)\?//'
run Q11 'quotes kept' 's/value=\$\{BASH_REMATCH\[1\]\}/value=\$value/'
run Q12 'git grep as regex (no -F)' 's/grep -q -F -f -/grep -q -f -/'
run Q13 'rollback restores the failed tag' 's/API_TAG=\$previous compose up/API_TAG=\$tag compose up/'
run Q14 '.current written before readiness' 's/if API_TAG=\$tag compose up -d --pull "\$pull" --wait --wait-timeout 120 api; then\n  printf/printf "%s\\n" "\$tag" >"\$current_file"\nif API_TAG=\$tag compose up -d --pull "\$pull" --wait --wait-timeout 120 api; then\n  printf/'
run Q15 'no --wait on the new API' 's/--wait --wait-timeout 120 api; then/api; then/'
run Q16 'migrate after the restart' 's/(API_TAG=\$tag compose run[^\n]*\n)\n(if API_TAG[^\n]*\n)/\n$2  $1/'
run Q17 'cloudflared started for local-*' 's/\[\[ \$tag == local-\* \]\] \|\| compose up -d cloudflared/compose up -d cloudflared/'
run Q18 'local-* pulls from the registry' 's/  pull=never/  pull=missing/'
run Q19 'rollback failure exits 0' 's/fail "\$tag did not become ready; \$previous is restored/echo "\$tag did not become ready; \$previous is restored/'
git diff --quiet -- "$f" && echo "deploy.sh restored: clean"
