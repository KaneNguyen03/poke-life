#!/usr/bin/env bash
# usage: mutant.sh <id> <file> <from-file> <to-file> <unit|e2e|both> [playwright -g filter]
# Replaces the exact text in <from-file> with <to-file> once in <file>, runs the tests, reverts.
set -u
id=$1; file=$2; from=$3; to=$4; mode=$5; filter=${6:-}
clone=/tmp/tmp.Ua3wcltSDp/clone
log=/tmp/tmp.Ua3wcltSDp/logs/mutants/$id.log
mkdir -p /tmp/tmp.Ua3wcltSDp/logs/mutants
cd "$clone" || exit 99
while awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l>4)}'; do sleep 20; done
node -e '
const fs=require("fs"); const [f,a,b]=process.argv.slice(1);
const src=fs.readFileSync(f,"utf8"), from=fs.readFileSync(a,"utf8").replace(/\n$/,""), to=fs.readFileSync(b,"utf8").replace(/\n$/,"");
const n=src.split(from).length-1; if(n!==1){console.error("match count "+n); process.exit(3)}
fs.writeFileSync(f, src.replace(from,to));' "$file" "$from" "$to" || { echo "$id: mutant did not apply" | tee "$log"; exit 3; }
{
  echo "# mutant $id at $(git rev-parse HEAD), $(date -u +%FT%TZ)"
  git diff -- "$file"
  if [ "$mode" = unit ] || [ "$mode" = both ]; then
    echo "\$ npx --no-install vitest run --root apps/web"
    npx --no-install vitest run --root apps/web 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -E '✓|✗|×|FAIL|Tests |Test Files|AssertionError|Expected|Received' | grep -v '✓' | head -40
    echo "unit exit ${PIPESTATUS[0]}"
  fi
  if [ "$mode" = e2e ] || [ "$mode" = both ]; then
    echo "\$ npm run build -w @poke-life/web && npx --no-install playwright test ${filter:+-g \"$filter\"}"
    npm run build -w @poke-life/web > /dev/null 2>&1 || echo "build failed"
    if [ -n "$filter" ]; then npx --no-install playwright test -g "$filter" > /tmp/tmp.Ua3wcltSDp/logs/mutants/$id.e2e.txt 2>&1; else npx --no-install playwright test > /tmp/tmp.Ua3wcltSDp/logs/mutants/$id.e2e.txt 2>&1; fi
    code=$?
    sed 's/\x1b\[[0-9;]*m//g' /tmp/tmp.Ua3wcltSDp/logs/mutants/$id.e2e.txt | grep -E '✘|✓|passed|failed|Error:|Expected|Received|›.*spec.ts:[0-9]+' | cut -c1-220 | head -40
    echo "e2e exit $code"
  fi
} > "$log" 2>&1
git checkout -- "$file"
git diff --quiet || echo "WARNING: clone not clean after $id" >> "$log"
grep -E 'exit|did not apply|WARNING' "$log" | tr '\n' ' '; echo " <- $id"
