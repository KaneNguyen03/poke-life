#!/usr/bin/env bash
# usage: mutant-probe.sh <id> <file> <from> <to> <probe-file> [grep]: apply, build web, run my probe, revert, rebuild
set -u
id=$1; file=$2; from=$3; to=$4; probe=$5; filter=${6:-}
clone=/tmp/tmp.Ua3wcltSDp/clone
log=/tmp/tmp.Ua3wcltSDp/logs/mutants/$id.probe.log
cd "$clone" || exit 99
while awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l>4)}'; do sleep 20; done
node -e '
const fs=require("fs"); const [f,a,b]=process.argv.slice(1);
const src=fs.readFileSync(f,"utf8"), from=fs.readFileSync(a,"utf8"), to=fs.readFileSync(b,"utf8");
if(src.split(from).length!==2){process.exit(3)} fs.writeFileSync(f, src.replace(from,to));' "$file" "$from" "$to" || { echo "did not apply"; exit 3; }
{
  echo "# my probe $probe against mutant $id"
  git diff -- "$file"
  npm run build -w @poke-life/web > /dev/null 2>&1 || echo "build failed"
  npx --no-install playwright test -c /tmp/tmp.Ua3wcltSDp/qa/qa.config.ts "$probe" ${filter:+-g "$filter"} 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -vE 'WebServer|^\s*$' | cut -c1-1500
  echo "probe exit ${PIPESTATUS[0]}"
} > "$log" 2>&1
git checkout -- "$file"
npm run build -w @poke-life/web > /dev/null 2>&1 && echo "rebuilt clean" >> "$log"
git diff --quiet || echo "WARNING: not clean" >> "$log"
grep -E 'probe exit|WARNING|rebuilt' "$log" | tr '\n' ' '; echo " <- $id"
