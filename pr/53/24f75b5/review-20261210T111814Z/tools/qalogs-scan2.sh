#!/usr/bin/env bash
S=/tmp/tmp.1HiEPmFnYu; o=$S/logs/v6-rule/qa-logs-scan-24f75b5.txt
{
echo "qa-logs at $(git -C $S/clone rev-parse origin/qa-logs), $(find $S/data/qalogs -type f | wc -l) files, staged under neutral names as save-log.sh does (plus one file of all names)"
for cfg in main:$S/priv/cfg-main.toml 7783fb7:$S/priv/cfg-7783.toml 24f75b5:$S/clone/scripts/qa/gitleaks-logs.toml v6-only-24f75b5:$S/priv/cfg-v6.toml; do
  n=${cfg%%:*}; c=${cfg#*:}
  $S/tools/gate.sh
  s0=$(date +%s)
  gitleaks dir $S/data/qascan --no-banner --redact --log-level error --ignore-gitleaks-allow -c "$c" --report-format json --report-path $S/priv/qascan-$n.json >/dev/null 2>&1; code=$?
  echo "config $n: gitleaks exit $code, $(node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1]));const c={};for(const x of f)c[x.RuleID]=(c[x.RuleID]||0)+1;console.log(f.length+" findings "+JSON.stringify(c))' $S/priv/qascan-$n.json), $(( $(date +%s) - s0 )) s"
done
echo "raw prefix occurrences (any case, : or %3a between groups), by node over the original files: $(node -e '
const fs=require("fs"),p=require("path");const re=new RegExp(["fd"+"7a","115c","a1e0"].join("(?::|%3a|%3A)"),"gi");
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]);
let n=0,f=[];for(const x of walk(process.argv[1])){const m=fs.readFileSync(x,"latin1").match(re);if(m){n+=m.length;f.push(p.relative(process.argv[1],x))}}console.log(n+" in "+f.length+" files: "+f.join(", "))' $S/data/qalogs)"
} > $o 2>&1
cat $o
