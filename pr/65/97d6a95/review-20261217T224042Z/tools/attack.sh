#!/usr/bin/env bash
# usage: attack.sh <clone> <logdir> <label>
# Backs up the files the five p62/p65 patches touch, applies the patches with the runner's own
# applyByLines (the p62 and p65 hunks share context in orders.module.ts), runs the root
# `npm run lint` as the cases do, judges each case's `catches` (flags im) by the runner's rules,
# then puts the backed-up files back.
set -uo pipefail
clone="$1"; logs="$2"; label="$3"
cases=(p62-lint-module-edge-orders-users p62-lint-common-imports-module p62-lint-pure-domain-imports-node-fs p62-lint-pure-contracts-imports-node-fs p65-lint-module-edges-every-folder)
names=(OU CO DO CT EF)
cd "$clone" || exit 2
bak="$logs/.bak-$label"; mkdir -p "$bak"
targets=$(for c in "${cases[@]}"; do grep -E '^\+\+\+ b/' "evals/planted/cases/$c/defect.patch" | sed 's#^+++ b/##'; done | sort -u)
for f in $targets; do mkdir -p "$bak/$(dirname "$f")"; cp -p "$f" "$bak/$f"; done
restore() { for f in $targets; do cp -p "$bak/$f" "$f"; done; rm -rf -- "$bak"; }
if ! node --input-type=module -e '
  import { readFileSync } from "node:fs";
  const { applyByLines } = await import(process.cwd() + "/evals/planted/lib.mjs");
  for (const c of process.argv.slice(1)) {
    const r = applyByLines(process.cwd(), readFileSync(`evals/planted/cases/${c}/defect.patch`, "utf8"));
    if (r.error) { console.error(`${c}: ${r.error}`); process.exit(3); }
  }' "${cases[@]}"; then
  echo "$label: a patch does not apply" | tee -a "$logs/attack-table.txt"; restore; exit 2
fi
start=$(date +%s)
CI=1 NO_COLOR=1 FORCE_COLOR=0 npm run lint > "$logs/$label.log" 2>&1
code=$?
secs=$(( $(date +%s) - start ))
restore
line="$label exit=$code ${secs}s"
for i in "${!cases[@]}"; do
  c=${cases[$i]}
  m=$(node -e '
    const fs = require("fs");
    const c = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    process.stdout.write(new RegExp(c.check.catches, "im").test(fs.readFileSync(process.argv[2], "utf8")) ? "match" : "nomatch");
  ' "evals/planted/cases/$c/case.json" "$logs/$label.log")
  if [ "$code" = 0 ]; then r=SURVIVED; elif [ "$m" = match ]; then r=CAUGHT; else r=miss; fi
  line="$line ${names[$i]}=$r"
done
echo "$line" | tee -a "$logs/attack-table.txt"
