#!/usr/bin/env bash
# One perl substitution on infra/deploy.sh per mutant, then node --test infra/test/, then restore.
set -u
cd "$1"
f=infra/deploy.sh
orig=<scratch>/probe/deploy.sh.orig
cp "$f" "$orig"
run() {
  local id=$1 desc=$2 expr=$3
  perl -0pi -e "$expr" "$f"
  if cmp -s "$f" "$orig"; then echo "$id | $desc | NOT APPLIED"; return; fi
  out=$(node --test infra/test/ 2>&1); s=$?
  fails=$(grep -E '^ℹ fail' <<<"$out" | awk '{print $3}')
  first=$(grep -E '^\s+✖' <<<"$out" | head -1 | sed -E 's/^\s+✖ //; s/ \([0-9.]+ms\)//' | cut -c1-90)
  echo "$id | $desc | exit=$s fail=$fails | $([ $s -ne 0 ] && echo "killed ($first)" || echo SURVIVED)"
  cp "$orig" "$f"
}
run Q13 'restore brings back the failed tag' 's/API_TAG=\$previous compose up/API_TAG=\$tag compose up/'
run Q14 '.current written before readiness' 's/(\nif API_TAG=\$tag compose up)/\nprintf "%s\\n" "\$tag" >"\$current_file"$1/'
run Q15 'no --wait on the new API' 's/--wait --wait-timeout 120 api; then/api; then/'
run Q16 'migrate after the API starts' 's/(API_TAG=\$tag compose run[^\n]*\n)(\nif API_TAG[^\n]*\n)/$2  $1/'
run Q17 'cloudflared started for local-*' 's/\[\[ \$tag == local-\* \]\] \|\| compose up -d cloudflared/compose up -d cloudflared/'
run Q18 'local-* pulls' 's/  pull=never/  pull=missing/'
run Q19 'a deploy that rolled back exits 0' 's/  fail "\$1; \$previous is restored/  echo "deploy: \$1; \$previous is restored/'
run R1 'compose config failure ignored' 's/environment=\$\(compose config --environment\) \|\|\n    fail "compose cannot resolve the values of infra\/.env, so nothing is deployed"/environment=\$(compose config --environment) || true/'
run R2 'reads infra/.env itself, not compose' 's/environment=\$\(compose config --environment\)/environment=\$(cat "\$infra\/.env")/'
run R3 'searched as a pattern (no -F)' 's/grep -q -F -f -/grep -q -f -/'
run R4 'empty values searched' 's/\[\[ -n \$value \]\] \|\| continue/:/'
run R5 'value printed in the message' 's/fail "\$name is a value published/fail "\$name=\$value is a value published/'
run R6 'only the first secret checked' 's/for name in "\$\{SECRETS\[@\]\}"; do/for name in "\${SECRETS[0]}"; do/'
run T1 'no HUP trap' 's/^trap .restore_previous "\$tag was interrupted by SIGHUP". HUP\n//m'
run T2 'no INT trap' 's/^trap .restore_previous "\$tag was interrupted by SIGINT". INT\n//m'
run T3 'no TERM trap' 's/^trap .restore_previous "\$tag was interrupted by SIGTERM". TERM\n//m'
run T4 'signals not ignored during the restore' 's/restore_previous\(\) \{\n  trap .. HUP INT TERM\n/restore_previous() {\n/'
run T5 'signals not ignored after the new tag is ready' 's/then\n  trap .. HUP INT TERM\n/then\n/'
run T6 'a failed echo to a dead terminal is not caught' 's/ >&2 \|\| exec >\/dev\/null 2>&1/ >\&2/'
run T7 'traps set only after the migration' 's/(\ntrap .restore_previous[^\n]*HUP\ntrap [^\n]*INT\ntrap [^\n]*TERM\n)(.*?prisma migrate deploy\n)/\n$2$1/s'
run T8 'restore without --wait' 's/API_TAG=\$previous compose up -d --pull "\$pull" --wait --wait-timeout 120 api/API_TAG=\$previous compose up -d --pull "\$pull" api/'
cmp -s "$f" "$orig" && git diff --quiet -- "$f" && echo "deploy.sh restored: clean"
