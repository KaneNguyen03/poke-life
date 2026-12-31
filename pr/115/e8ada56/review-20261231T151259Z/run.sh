#!/usr/bin/env bash
# run.sh <variant> <label> <i> [vitest args]: one run of ops.test.ts (or the args), one TSV row
set -u
S=<scratch>; v=$1; label=$2; i=$3; shift 3
F=$S/clone/apps/api/src/modules/ops/ops.test.ts
[ "$v" = - ] || cp "$S/v/$v.ts" "$F"
cd $S/clone/apps/api
o=$S/logs/raw/$label-$i; mkdir -p $S/logs/raw
load=$(cut -d' ' -f1 /proc/loadavg); s=$(date +%s%3N)
QA_MARKS=$S/logs/marks-$label.jsonl nice -n 10 timeout -k 5 600 ../../node_modules/.bin/vitest run --project unit "$@" --reporter=default --reporter=json --outputFile.json="$o.json" > "$o.txt" 2>&1 < /dev/null
rc=$?; e=$(date +%s%3N)
node -e '
const r=JSON.parse(require("fs").readFileSync(process.argv[1]));
const t=r.testResults.flatMap(f=>f.assertionResults).find(a=>a.title.startsWith("sends nothing to the address a redirect names"));
const why=(t?.failureMessages??[]).join(" ").split("\n")[0].slice(0,90);
console.log(process.argv.slice(2).join("\t")+`\t${t?.status}\tms=${Math.round(t?.duration??-1)}\tpass=${r.numPassedTests}\tfail=${r.numFailedTests}\t${why}`)' "$o.json" "$label" "$i" "load=$load" "rc=$rc" "wall=$((e-s))" >> $S/logs/$label.tsv 2>&1 || echo "$label $i NOJSON rc=$rc load=$load" >> $S/logs/$label.tsv
