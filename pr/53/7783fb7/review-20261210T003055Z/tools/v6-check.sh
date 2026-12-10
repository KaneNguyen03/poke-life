#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.RxHMPPvMfH; clone="$S/clone"; forms="$S/priv/v6forms.json"
w="$(mktemp -d "$S/priv/v6.XXXXXX")"
sed -n "/^pass=0; fail=0\$/,/^held() {\$/p" "$clone/scripts/qa/qa.test.sh" | head -n -1 > "$w/masked.sh"
n=$(node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1]));console.log(f.must.length+f.mustNot.length)' "$forms")
printf 'set\tform\tguard_raw\tguard_rules\tmask_changed\tguard_after_mask\n'
for i in $(seq 0 $((n - 1))); do
  node -e 'const f=JSON.parse(require("fs").readFileSync(process.argv[1]));const all=[...f.must.map(x=>["must",...x]),...f.mustNot.map(x=>["must-not",...x])];const [s,k,v]=all[+process.argv[2]];require("fs").writeFileSync(process.argv[3],`peer ${v} up\n`);require("fs").writeFileSync(process.argv[4],s+"\t"+k)' "$forms" "$i" "$w/in.txt" "$w/meta"
  rm -rf "$w/g"; mkdir "$w/g"; cp "$w/in.txt" "$w/g/file.txt"
  (cd "$clone" && gitleaks dir "$w/g" --no-banner --redact --log-level error --ignore-gitleaks-allow -c scripts/qa/gitleaks-logs.toml --report-format json --report-path "$w/r.json" >/dev/null 2>&1); gr=$?
  rules=$(node -e 'console.log([...new Set(JSON.parse(require("fs").readFileSync(process.argv[1])).map(f=>f.RuleID+(f.Tags.some(t=>t.startsWith("decoded"))?"(decoded)":"")))].join(",")||"-")' "$w/r.json")
  (source "$w/masked.sh"; masked "ok   x" 1 "$w/in.txt") | tail -n +2 | sed 's/^     | //' > "$w/m.txt"
  changed=no; cmp -s "$w/m.txt" "$w/in.txt" || changed=yes
  rm -rf "$w/g"; mkdir "$w/g"; cp "$w/m.txt" "$w/g/file.txt"
  (cd "$clone" && gitleaks dir "$w/g" --no-banner --redact --log-level error --ignore-gitleaks-allow -c scripts/qa/gitleaks-logs.toml >/dev/null 2>&1); ga=$?
  printf '%s\t%s\t%s\t%s\t%s\n' "$(cat "$w/meta")" "$gr" "$rules" "$changed" "$ga"
done
rm -rf -- "$w"
