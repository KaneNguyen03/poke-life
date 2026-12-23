#!/usr/bin/env bash
# Usage: mutate.sh <checkout> <test-file> <ids...>. One perl substitution on infra/deploy.sh per mutant,
# then node --test <test-file>, then the original is put back.
set -u
cd "$1"
tests=$2
shift 2
f=infra/deploy.sh
orig=$(mktemp)
cp "$f" "$orig"
declare -A desc expr
add() { desc[$1]=$2; expr[$1]=$3; }
add Q13 'rollback restores the failed tag' 's/API_TAG=\$previous compose up/API_TAG=\$tag compose up/'
add Q14 '.current written before readiness' 's/\n  printf .%s\\n. "\$tag" >"\$current_file"\n/\n/; s/\nif API_TAG=\$tag compose up/\nprintf "%s\\n" "\$tag" >"\$current_file"\nif API_TAG=\$tag compose up/'
add Q15 'no --wait on the new API' 's/--wait --wait-timeout 120 api; then/api; then/'
add Q16 'migrate after the restart' 's/(API_TAG=\$tag compose run[^\n]*\n)\n(if API_TAG[^\n]*\n)/\n$2  $1/'
add Q17 'cloudflared started for local-*' 's/\[\[ \$tag == local-\* \]\] \|\| compose up -d cloudflared/compose up -d cloudflared/'
add Q18 'local-* pulls from the registry' 's/  pull=never/  pull=missing/'
add Q19 'a rollback exits 0' 's/  fail "\$1; \$previous is restored/  echo "\$1; \$previous is restored/'
add P1 'refusal never called' 's/^refuse_published_secrets$/true/m'
add P2 'ANTHROPIC_API_KEY not a secret' 's/ TUNNEL_TOKEN ANTHROPIC_API_KEY\)/ TUNNEL_TOKEN)/'
add P3 'git grep error lets it through' 's/\*\) fail "cannot search/*) true; : "cannot search/'
add P4 'value printed in the message' 's/fail "\$name is a value published/fail "\$name=\$value is a value published/'
add P5 'compose failure lets it through' 's/\) \|\|\n    fail "compose cannot resolve[^\n]*"/) || true/'
add P6 'empty values not skipped' 's/\[\[ -n \$value \]\] \|\| continue/:/'
add P7 'git grep as a pattern (no -F)' 's/grep -q -F -f -/grep -q -f -/'
add T1 'no trap on HUP' 's/^trap .restore_previous "\$tag was interrupted by SIGHUP". HUP\n//m'
add T2 'no trap on TERM' 's/^trap .restore_previous "\$tag was interrupted by SIGTERM". TERM\n//m'
add T3 'output kept on a dead terminal' 's/ \|\| exec >\/dev\/null 2>&1//'
for id in "$@"; do
  cp "$orig" "$f"
  perl -0pi -e "${expr[$id]}" "$f"
  if cmp -s "$f" "$orig"; then echo "$id | ${desc[$id]} | NOT APPLIED"; continue; fi
  out=$(timeout 300 node --test "$tests" 2>&1); s=$?
  fails=$(grep -E '^ℹ fail' <<<"$out" | awk '{print $3}')
  echo "$id | ${desc[$id]} | exit=$s fail=$fails | $([ $s -ne 0 ] && echo red || echo SURVIVED)"
done
cp "$orig" "$f"
rm -f "$orig"
cmp -s "$f" <(git show HEAD:"$f") && echo "deploy.sh restored: same as HEAD" || echo "deploy.sh restored: DIFFERS from HEAD"
