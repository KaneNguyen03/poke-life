#!/usr/bin/env bash
set -u
S=<scratch>; C=$S/clone; L=$S/logs/allure-check.txt; : > $L
found() { find $C -name 'allure-results*' -not -path '*/node_modules/*' | wc -l; }
$S/waitload.sh > /dev/null
touch $S/marker; echo "A1 ALLURE_RESULTS_DIR unset: npx playwright test" >> $L
(cd $C && env -u ALLURE_RESULTS_DIR npx playwright test > $S/logs/allure-a1.txt 2>&1); echo "exit $? ; $(grep -E 'passed|failed' $S/logs/allure-a1.txt | tail -1)" >> $L
echo "allure-results folders in the clone: $(found); allure result files anywhere under the clone: $(find $C -name '*-result.json' -newer $S/marker -not -path '*/node_modules/*' 2>/dev/null | wc -l)" >> $L
echo "A2 relative path: ALLURE_RESULTS_DIR=allure-results npx playwright test --list" >> $L
(cd $C && ALLURE_RESULTS_DIR=allure-results npx playwright test --list > $S/logs/allure-a2.txt 2>&1); echo "exit $?" >> $L
grep -o 'ALLURE_RESULTS_DIR must be an absolute path[^(]*' $S/logs/allure-a2.txt | head -1 >> $L
echo "allure-results folders in the clone: $(found)" >> $L
rm -rf -- $S/allure; mkdir $S/allure
$S/waitload.sh > /dev/null
echo "A3 absolute path: ALLURE_RESULTS_DIR=$S/allure npx playwright test" >> $L
(cd $C && ALLURE_RESULTS_DIR=$S/allure npx playwright test > $S/logs/allure-a3.txt 2>&1); echo "exit $? ; $(grep -E 'passed|failed' $S/logs/allure-a3.txt | tail -1)" >> $L
node -e '
const fs=require("fs"),p=process.argv[1];
const res=fs.readdirSync(p).filter(f=>f.endsWith("-result.json")).map(f=>JSON.parse(fs.readFileSync(p+"/"+f,"utf8")));
const types=r=>{const out=[];const walk=s=>{for(const a of s.attachments||[])out.push(a.type);for(const st of s.steps||[])walk(st)};walk(r);return out};
console.log("results:",res.length,"| files in folder:",fs.readdirSync(p).length,"| webm files:",fs.readdirSync(p).filter(f=>f.endsWith(".webm")).length);
for(const r of res){const feature=(r.labels||[]).filter(l=>l.name==="feature").map(l=>l.value);console.log("- status",r.status,"| label names:",[...new Set((r.labels||[]).map(l=>l.name))].sort().join(","),"| feature is Checkout and payment:",feature.length===1&&feature[0]==="Checkout and payment","| attachment types:",[...new Set(types(r))].sort().join(","))}
' $S/allure >> $L
echo "allure-results folders in the clone: $(found)" >> $L
(cd $C && git status --short | sed 's/^/dirty: /') >> $L
cat $L
