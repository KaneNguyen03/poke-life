#!/bin/bash
# Each mutant: one edit to planted-defects.yml or e2e-scope.mjs in a copy, then run.test.mjs.
S=<scratch>
F=$S/ff-wf
rm -rf $F; mkdir -p $F/evals $F/.github/workflows; cp -r $S/clone/evals/planted $F/evals/
cp $S/clone/.github/workflows/planted-defects.yml $F/.github/workflows/; ln -s $S/clone/apps $F/apps
cd $F && git init -q && git add -A && git -c user.name=qa -c user.email=qa@example.invalid commit -qm base
mutant() {
  local name=$1 file=$2 from=$3 to=$4 from2=$5 to2=$6
  git -C $F checkout -q -- .
  FROM="$from" TO="$to" FROM2="$from2" TO2="$to2" python3 -I -c "
import os
p='$F/$file'; s=open(p).read()
for f, t in [(os.environ['FROM'], os.environ['TO']), (os.environ.get('FROM2', ''), os.environ.get('TO2', ''))]:
    if not f: continue
    assert s.count(f)==1, ('not unique', s.count(f)); s=s.replace(f,t)
open(p,'w').write(s)" || { echo "== $name: NOT APPLIED"; return; }
  echo "== $name"; git -C $F diff -U0 | grep -E '^[-+][^-+]' | sed 's/^/   /'
  $S/bin/noai node evals/planted/run.test.mjs > $S/logs/mutant-$name.log 2>&1
  echo "   exit $? : $(grep -E '^[0-9]+/[0-9]+ passed' $S/logs/mutant-$name.log)"
  grep -E '^FAIL|^AssertionError' $S/logs/mutant-$name.log | cut -c1-200 | sed 's/^/   /'
}
mutant drop-shell-bash .github/workflows/planted-defects.yml "        shell: bash
        env:
          EVENT: \${{ github.event_name }}
        run: |
          eval \"\$EXTRACT_PLANTED\"
          scope=evals/planted/e2e-scope.mjs" "        env:
          EVENT: \${{ github.event_name }}
        run: |
          eval \"\$EXTRACT_PLANTED\"
          scope=evals/planted/e2e-scope.mjs"
mutant drop-refusal .github/workflows/planted-defects.yml "          grep -qxE 'run=[01]' \"\$GITHUB_OUTPUT\" || { echo \"::error::e2e-scope decided nothing (no run=0 or run=1)\"; exit 1; }
" ""
mutant drop-both .github/workflows/planted-defects.yml "        shell: bash
        env:
          EVENT: \${{ github.event_name }}
        run: |
          eval \"\$EXTRACT_PLANTED\"
          scope=evals/planted/e2e-scope.mjs" "        env:
          EVENT: \${{ github.event_name }}
        run: |
          eval \"\$EXTRACT_PLANTED\"
          scope=evals/planted/e2e-scope.mjs" "          grep -qxE 'run=[01]' \"\$GITHUB_OUTPUT\" || { echo \"::error::e2e-scope decided nothing (no run=0 or run=1)\"; exit 1; }
" ""
mutant probe-fails-open .github/workflows/planted-defects.yml "            elif [ \"\$tiers\" != 0 ]; then" "            elif false; then"
mutant fixtures-not-read evals/planted/e2e-scope.mjs "p === 'scripts/dev-env.test.mjs'," "p === 'scripts/dev-env.test.mjs' || p === 'e2e/fixtures.ts',"
mutant prisma-schema-not-read evals/planted/e2e-scope.mjs "p === 'scripts/dev-env.test.mjs'," "p === 'scripts/dev-env.test.mjs' || p === 'apps/api/prisma/schema.prisma',"
git -C $F checkout -q -- .
