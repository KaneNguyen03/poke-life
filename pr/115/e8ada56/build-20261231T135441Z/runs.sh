#!/usr/bin/env bash
# runs.sh <label> <count> <vitest args...>: one row per run
set -u
label=$1; n=$2; shift 2
here=$(dirname "$0")
cd <checkout>/apps/api
for i in $(seq 1 "$n"); do
  load=$(cut -d' ' -f1 /proc/loadavg); s=$(date +%s%3N)
  nice -n 10 timeout -k 5 900 ../../node_modules/.bin/vitest run --project unit "$@" --reporter=default --reporter=json --outputFile.json="$here/$label-$i.json" > "$here/$label-$i.txt" 2>&1
  rc=$?; e=$(date +%s%3N)
  node -e '
    const r=JSON.parse(require("fs").readFileSync(process.argv[1]));
    const t=r.testResults.flatMap(f=>f.assertionResults).find(a=>a.title.startsWith("sends nothing to the address a redirect names"));
    console.log(process.argv.slice(2).join("\t")+`\ttest=${t?.status}\tms=${Math.round(t?.duration??-1)}\tpassed=${r.numPassedTests}\tfailed=${r.numFailedTests}\tskipped=${r.numPendingTests}\tfiles=${r.testResults.length}`)' "$here/$label-$i.json" "$label" "$i" "load=$load" "rc=$rc" "wall=$((e-s))" | tee -a "$here/$label.tsv"
done
echo "$label done" | tee -a "$here/$label.tsv"
