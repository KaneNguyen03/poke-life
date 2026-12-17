#!/usr/bin/env bash
set -u
W=<work>
R=<checkout>
cd "$R"
H=apps/web/src/app/Header.tsx
S=e2e/header.spec.ts
out=$W/e2e-mutants; mkdir -p "$out"
: > "$out/summary.txt"
run() {
  local name=$1 probe=$2
  npm run build -w @poke-life/web > "$out/$name.$probe.build.log" 2>&1 || { echo "$name $probe BUILD FAILED" >> "$out/summary.txt"; return; }
  npx --no-install playwright test "$S" > "$out/$name.$probe.log" 2>&1
  local code=$?
  echo "$name probe=$probe exit=$code $(grep -E '^ +[0-9]+ (passed|failed)' "$out/$name.$probe.log" | tr -s ' ' | tr '\n' ' ')" >> "$out/summary.txt"
}
for m in M43-nav-no-wrap-clipped M38-en-cart-breakpoint M39-vi-cart-rule-removed M40-nav-no-wrap M41-badge-over-wordmark M44-no-min-w-0-d0ce95f-header; do
  while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done
  git apply "$W/mutants/$m.diff" || { echo "$m APPLY FAILED" >> "$out/summary.txt"; continue; }
  run "$m" head
  if [ "$m" = M43-nav-no-wrap-clipped ]; then
    git show origin/main:$S > "$S"
    npx --no-install playwright test "$S" > "$out/$m.main-probe.log" 2>&1
    echo "$m probe=main exit=$? $(grep -E '^ +[0-9]+ (passed|failed)' "$out/$m.main-probe.log" | tr -s ' ' | tr '\n' ' ')" >> "$out/summary.txt"
    git checkout -q HEAD -- "$S"
  fi
  git checkout -q HEAD -- "$H"
done
npm run build -w @poke-life/web > "$out/clean-rebuild.log" 2>&1
echo "clean rebuild exit=$?" >> "$out/summary.txt"
git status --short >> "$out/summary.txt"
echo DONE >> "$out/summary.txt"
