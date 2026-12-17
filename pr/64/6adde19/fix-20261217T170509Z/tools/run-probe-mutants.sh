#!/usr/bin/env bash
set -u
W=<work>/r4
R=<checkout>
cd "$R"
label=$1; shift
out=$W/e2e-$label; mkdir -p "$out"
: > "$out/summary.txt"
H=apps/web/src/app/Header.tsx
for m in "$@"; do
  while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done
  if [ "$m" != head ]; then git apply "$W/mutants/$m.diff" || { echo "$m APPLY FAILED" >> "$out/summary.txt"; continue; }; fi
  npm run build -w @poke-life/web > "$out/$m.build.log" 2>&1 || echo "$m BUILD FAILED" >> "$out/summary.txt"
  npx --no-install playwright test e2e/header.spec.ts > "$out/$m.log" 2>&1
  code=$?
  echo "$m exit=$code $(grep -E '^ +[0-9]+ (passed|failed)' "$out/$m.log" | tr -s ' ' | tr '\n' ' ')" >> "$out/summary.txt"
  git checkout -q HEAD -- "$H"
done
npm run build -w @poke-life/web > "$out/clean-rebuild.log" 2>&1
echo "clean rebuild exit=$?" >> "$out/summary.txt"
git status --short >> "$out/summary.txt"
echo DONE >> "$out/summary.txt"
