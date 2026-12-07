#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.w4iPIPuJhh
qa=${1:-$S/clone/scripts/qa/qa.test.sh}
priv=$S/private
mkdir -p "$priv/in" "$priv/out" "$S/logs/shown"
node "$S/bin/shown-inputs.mjs" "$priv/in/input.txt" "$S/logs/shown/cases.tsv"
eval "$(sed -n '/^shown() {/,/^}/p' "$qa")"
shown "$priv/in/input.txt" > "$priv/out/shown.txt"
cd "$S/clone"
for which in in out; do
  gitleaks dir "$priv/$which" -c scripts/qa/gitleaks-logs.toml --no-banner --redact --report-format json --report-path "$priv/$which.json" > /dev/null 2>&1
  echo "gitleaks on $which: exit $? $(node -e 'const r=require(process.argv[1]); console.log(JSON.stringify(r.map(x=>x.RuleID+"@"+x.StartLine)))' "$priv/$which.json")"
done
