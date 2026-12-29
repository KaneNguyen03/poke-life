#!/usr/bin/env bash
# planted.sh <clone>: edits in the scratch clone, then the planted case that meets them.
set -uo pipefail
cd "$1"
case_run() { nice -n 10 timeout -k 5 600 node evals/planted/run.mjs --only "$1" 2>&1 | grep -vE '^\s*$' | tail -n 8 | cut -c1-420; echo "exit ${PIPESTATUS[0]}"; }
back() { git checkout -q -- infra; git status --porcelain; }
edit() { # file line from to
  sed -i "$2s#$3#$4#" "$1"
  git diff -U0 -- "$1" | grep -E '^[-+][^-+]'
}
echo "--- baseline: p88-deploy-restore-signals-not-ignored on the tree as it is"
case_run p88-deploy-restore-signals-not-ignored
echo "--- infra/deploy.sh:54 edited"
edit infra/deploy.sh 54 "HUP INT TERM" "HUP INT TERM QUIT"; case_run p88-deploy-restore-signals-not-ignored; back
echo "--- infra/deploy.sh:54 re-indented"
edit infra/deploy.sh 54 "^  trap" "    trap"; case_run p88-deploy-restore-signals-not-ignored; back
echo "--- infra/deploy.sh:89 edited"
edit infra/deploy.sh 89 "HUP INT TERM" "HUP INT TERM QUIT"; case_run p88-deploy-signal-after-ready; back
echo "--- infra/restore.sh:94 edited"
edit infra/restore.sh 94 "refuse_open_sessions" "refuse_open_sessions now"; case_run p91-restore-open-session; back
echo "--- infra/systemd/poke-life-job.sh:42 edited"
edit infra/systemd/poke-life-job.sh 42 "wait_for_db" "wait_for_db now"; case_run p91-job-no-db-wait; back
echo "--- the pull line, infra/deploy.sh:82, edited"
edit infra/deploy.sh 82 "compose pull api" "compose pull --quiet api"; case_run p88-deploy-traps-after-migration; back
echo "--- --regenerate on the twin case, infra/deploy.sh:54 edited"
edit infra/deploy.sh 54 "HUP INT TERM" "HUP INT TERM QUIT"
nice -n 10 timeout -k 5 600 node evals/planted/run.mjs --regenerate p88-deploy-restore-signals-not-ignored 2>&1 | tail -n 5 | cut -c1-420
git status --porcelain; back
echo "--- a move of the first case from :54 to :89, judged by the base with a product path changed"
python3 -I - <<'PY'
import re
p='evals/planted/cases/p88-deploy-restore-signals-not-ignored/defect.patch'
open(p,'w').write(open('evals/planted/cases/p88-deploy-signal-after-ready/defect.patch').read())
PY
echo "" >> infra/deploy.sh
base="$(mktemp -d)"
git archive origin/main evals/planted | tar -x -C "$base"
nice -n 10 timeout -k 5 600 node "$base/evals/planted/run.mjs" --root . --head-cases evals/planted/cases --base "$(git rev-parse origin/main)" --only p88-deploy-restore-signals-not-ignored 2>&1 | tail -n 8 | cut -c1-420
git checkout -q -- evals infra; git status --porcelain
rm -rf "$base"; echo "removed $base"
echo "--- a path added to a section of plan-scope.json, then one dropped"
python3 -I - <<'PY'
import json
p='docs/process/plan-scope.json'
s=open(p).read(); d=json.loads(s)
k=next(iter(d)); print('top keys', list(d)[:6])
PY
node -e '
const fs=require("fs");const p="docs/process/plan-scope.json";const d=JSON.parse(fs.readFileSync(p));
const list=Object.values(d).find(v=>Array.isArray(v)&&v[0]?.paths)??Object.values(d.sections??d.plan??{});
const e=[...list].reverse().find(x=>x.paths?.length>1);
if(process.argv[1]==="add")e.paths.push("apps/api/src/made-up/**");else console.log("dropped",e.paths.pop(),"from",e.id??e.pr??e.title);
fs.writeFileSync(p,JSON.stringify(d,null,2)+"\n")' add; git diff --stat | tail -1
node scripts/guards/guards.test.mjs 2>&1 | tail -n 1; git checkout -q -- docs
node -e '
const fs=require("fs");const p="docs/process/plan-scope.json";const d=JSON.parse(fs.readFileSync(p));
const list=Object.values(d).find(v=>Array.isArray(v)&&v[0]?.paths)??Object.values(d.sections??d.plan??{});
const e=[...list].reverse().find(x=>x.paths?.length>1);
console.log("dropped",e.paths.pop(),"from",e.id??e.pr??e.title);
fs.writeFileSync(p,JSON.stringify(d,null,2)+"\n")'
node scripts/guards/guards.test.mjs 2>&1 | tail -n 1; git checkout -q -- docs; git status --porcelain
