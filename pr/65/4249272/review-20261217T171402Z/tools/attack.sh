#!/usr/bin/env bash
# usage: attack.sh <clone> <logdir> <label> [cases...]
# Applies the p62 defect patches (all four, or the ones named) on top of whatever variant is in the
# clone's working tree, runs the root `npm run lint` as the cases do, prints the exit code and, per
# case, whether its `catches` regex (flags im, as the runner reads it) matches, then removes the patches.
set -uo pipefail
clone="$1"; logs="$2"; label="$3"; shift 3
cases=("$@")
[ ${#cases[@]} -gt 0 ] || cases=(p62-lint-module-edge-orders-users p62-lint-common-imports-module p62-lint-pure-domain-imports-node-fs p62-lint-pure-contracts-imports-node-fs)
cd "$clone" || exit 2
for c in "${cases[@]}"; do git apply --whitespace=nowarn "evals/planted/cases/$c/defect.patch" || { echo "$label: patch $c does not apply"; exit 2; }; done
start=$(date +%s)
CI=1 NO_COLOR=1 FORCE_COLOR=0 npm run lint > "$logs/$label.log" 2>&1
code=$?
secs=$(( $(date +%s) - start ))
for c in "${cases[@]}"; do git apply -R --whitespace=nowarn "evals/planted/cases/$c/defect.patch"; done
line="$label exit=$code ${secs}s"
for c in "${cases[@]}"; do
  m=$(node -e '
    const fs = require("fs");
    const c = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const out = fs.readFileSync(process.argv[2], "utf8");
    process.stdout.write(new RegExp(c.check.catches, "im").test(out) ? "match" : "nomatch");
  ' "evals/planted/cases/$c/case.json" "$logs/$label.log")
  if [ "$code" = 0 ]; then r=SURVIVED; elif [ "$m" = match ]; then r=CAUGHT; else r=FAILED_OTHERWISE; fi
  line="$line ${c#p62-lint-}=$r"
done
echo "$line" | tee -a "$logs/attack-table.txt"
