#!/usr/bin/env bash
# after alone.sh: both ways, the whole file 30 times, the API's unit suite at the head and at main
S=<scratch>; T='sends nothing to the address a redirect names, and logs the failure'
until [ -e $S/logs/alone.done ]; do sleep 5; done
C=$S/clone; F=src/modules/ops/ops.test.ts
for v in delay9500 delay10300 hang; do bash $S/bin/run.sh $v ways $v $F -t "$T"; done
git -C $C apply evals/planted/cases/p91-sentry-follows-redirect/defect.patch 2>> $S/logs/ways.tsv
git -C $C diff --stat -- apps/api/src/modules/ops/sentry-logger.ts >> $S/logs/ways.tsv
for i in 1 2 3; do bash $S/bin/run.sh head ways defect-$i $F -t "$T"; done
git -C $C checkout -q -- apps/api/src/modules/ops/sentry-logger.ts
echo done > $S/logs/ways.done
for i in $(seq 1 30); do bash $S/bin/run.sh head file-head $i $F; done
echo done > $S/logs/file.done
for r in head:1 main:1 head:2 main:2 head:3 main:3; do
  v=${r%:*}; i=${r#*:}; cp $S/v/$v.ts $C/apps/api/$F; cd $C
  load=$(cut -d' ' -f1 /proc/loadavg); s=$(date +%s)
  nice -n 10 timeout -k 5 900 npm test -w @poke-life/api -- --reporter=default --reporter=json --outputFile.json=$S/logs/raw/suite-$v-$i.json > $S/logs/raw/suite-$v-$i.txt 2>&1 < /dev/null; rc=$?
  node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1]));const f=r.testResults.flatMap(x=>x.assertionResults.filter(a=>a.status==="failed").map(a=>x.name.split("/").pop()+" > "+a.title+" "+Math.round(a.duration)+"ms "+a.failureMessages.join(" ").split("\n")[0]));console.log(process.argv.slice(2).join("\t")+`\tpass=${r.numPassedTests}\tfail=${r.numFailedTests}\t${f.join(" | ")}`)' $S/logs/raw/suite-$v-$i.json suite-$v $i load=$load rc=$rc wall=$(($(date +%s)-s))s >> $S/logs/suite.tsv 2>&1
done
git -C $C checkout -q -- .
echo done > $S/logs/rest.done
