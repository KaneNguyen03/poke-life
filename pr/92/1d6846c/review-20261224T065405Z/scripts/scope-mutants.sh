#!/bin/bash
# Each mutant: one change to e2e-scope.mjs in a copy, then run.test.mjs; prints the red test names.
S=<scratch>
F=$S/ff-scope
rm -rf $F; mkdir -p $F/evals; cp -r $S/clone/evals/planted $F/evals/; ln -s $S/clone/apps $F/apps
cd $F && git init -q && git add -A && git -c user.name=qa -c user.email=qa@example.invalid commit -qm base
orig=$F/evals/planted/e2e-scope.mjs
cp $orig $S/e2e-scope.orig
mutant() {
  local name=$1 from=$2 to=$3
  cp $S/e2e-scope.orig $orig
  FROM="$from" TO="$to" python3 -I -c "
import os,sys
p='$orig'; s=open(p).read(); f=os.environ['FROM']; t=os.environ['TO']
assert s.count(f)==1, ('not unique', s.count(f)); open(p,'w').write(s.replace(f,t))"
  if [ $? -ne 0 ]; then echo "== $name: MUTATION NOT APPLIED"; return; fi
  echo "== $name"; diff $S/e2e-scope.orig $orig | sed 's/^/   /'
  $S/bin/noai node evals/planted/run.test.mjs > $S/logs/scope-mutant-$name.log 2>&1
  echo "   exit $? : $(grep -E '^[0-9]+/[0-9]+ passed' $S/logs/scope-mutant-$name.log)"
  grep -E '^FAIL' $S/logs/scope-mutant-$name.log | sed 's/^/   /'
}
mutant lockfile-not-read "p === 'scripts/dev-env.test.mjs'," "p === 'scripts/dev-env.test.mjs' || p === 'package-lock.json',"
mutant playwright-config-not-read "p === 'scripts/dev-env.test.mjs'," "p === 'scripts/dev-env.test.mjs' || p === 'playwright.config.ts',"
mutant fixtures-not-read "p === 'scripts/dev-env.test.mjs'," "p === 'scripts/dev-env.test.mjs' || p === 'e2e/fixtures.ts',"
mutant prisma-schema-not-read "p === 'scripts/dev-env.test.mjs'," "p === 'scripts/dev-env.test.mjs' || p === 'apps/api/prisma/schema.prisma',"
mutant dev-env-not-read "p === 'scripts/dev-env.test.mjs'," "p.startsWith('scripts/dev-env'),"
mutant workflow-not-read "p.startsWith('.github/') && p !== '.github/workflows/planted-defects.yml'" "p.startsWith('.github/')"
mutant decision-inverted "if (!NOT_READ.some(({ is }) => is(f)))" "if (NOT_READ.some(({ is }) => is(f)))"
mutant other-events-skip "if (event !== 'pull_request') return { run: true" "if (event !== 'pull_request') return { run: false"
mutant e2e-case-not-counted "return { run: true, why: \`\${f} is part of an e2e-tier case\` };" "continue;"
cp $S/e2e-scope.orig $orig
