#!/usr/bin/env bash
# fixcheck.sh: the review's suggested B1 fix in a temporary copy of the rule and the mask; run both form sets through it
S=/tmp/tmp.1HiEPmFnYu; w="$(mktemp -d $S/priv/fix.XXXXXX)"
git -C $S/clone show HEAD:scripts/qa/gitleaks-logs.toml > $w/cfg.toml
git -C $S/clone show HEAD:scripts/qa/qa.test.sh | sed -n "/^pass=0; fail=0\$/,/^held() {\$/p" | head -n -1 > $w/masked.sh
node -e '
const fs = require("fs"); const [c, m] = process.argv.slice(1);
let t = fs.readFileSync(c, "utf8"); const a = "(?::[0-9]{1,5})?(?:[^0-9a-f:]|$)"; if (!t.includes(a)) process.exit(1);
fs.writeFileSync(c, t.replace(a, "(?::[0-9]{1,5})?(?:[^0-9a-f:]|:[^0-9a-f]|:$|$)"));
let u = fs.readFileSync(m, "utf8"); const b = "(?=(?::[0-9]{1,5})?(?![0-9a-f:]))"; if (!u.includes(b)) process.exit(2);
fs.writeFileSync(m, u.replace(b, "(?=(?::[0-9]{1,5})?(?![0-9a-f]|:[0-9a-f]))"));' $w/cfg.toml $w/masked.sh || { echo "fix not applied"; exit 1; }
run() { local forms="$1" out="$2"
  n=$(node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1]));console.log(Array.isArray(f)?f.length:f.must.length+f.mustNot.length)' "$forms")
  for i in $(seq 0 $((n - 1))); do
    node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1]));const all=Array.isArray(f)?f:[...f.must.map(x=>["must",...x]),...f.mustNot.map(x=>["must-not",...x])];const [s,k,v]=all[+process.argv[2]];require("fs").writeFileSync(process.argv[3],(Array.isArray(f)?v:`peer ${v} up`)+"\n");require("fs").writeFileSync(process.argv[4],s+"\t"+k+"\t"+(Array.isArray(f)?all[+process.argv[2]][3]:""))' "$forms" "$i" $w/in.txt $w/meta
    IFS=$'\t' read -r set kind port < $w/meta
    rm -rf $w/g; mkdir $w/g; cp $w/in.txt $w/g/file.txt; gitleaks dir $w/g --no-banner --redact --log-level error -c $w/cfg.toml >/dev/null 2>&1; gr=$?
    (source $w/masked.sh; masked "ok   x" 1 $w/in.txt) | tail -n +2 | sed 's/^     | //' > $w/m.txt
    rm -rf $w/g; mkdir $w/g; cp $w/m.txt $w/g/file.txt; gitleaks dir $w/g --no-banner --redact --log-level error -c $w/cfg.toml >/dev/null 2>&1; ga=$?
    left=$(grep -ciE 'fd7a:115c:a1e0' $w/m.txt); pv=-; [ -n "$port" ] && { grep -qE "<tailnet address [0-9]+>\]?:$port([^0-9]|$)" $w/m.txt && pv=yes || pv=no; }
    printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$set" "$kind" "$gr" "$left" "$ga" "$pv"
  done > $out
}
run $S/priv/v6forms2.json $S/logs/v6-rule/fix-suggestion-forms2.tsv
run $S/priv/v6forms.json $S/logs/v6-rule/fix-suggestion-first-review.tsv
rm -rf -- "$w"
