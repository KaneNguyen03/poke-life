#!/usr/bin/env bash
# Scope-guard probes on throwaway local commits in the scratch clone; never pushed.
# usage: probe.sh <scope-file-ref: HEAD|origin/main> <label> <title> <path>...
set -u
clone=<scratch>/clone
cd "$clone" || exit 2
ref=$1; label=$2; title=$3; shift 3
base=$(git rev-parse 9e9ee4ee5d6281fcbbf7f34e00ecd1b1ec8ef4ca)
git checkout -q --detach "$base"
if [ "$ref" != HEAD ]; then
  git show "$ref:docs/process/plan-scope.json" > docs/process/plan-scope.json
  git show "$ref:scripts/guards/plan-scope.mjs" > scripts/guards/plan-scope.mjs
  git -c user.name=qa-probe -c user.email=qa-probe@example.invalid commit -q -am "probe: scope file of $ref"
  base=$(git rev-parse HEAD)
fi
for p in "$@"; do
  mkdir -p "$(dirname "$p")"
  if [ -f "$p" ]; then printf '\n' >> "$p"; else printf '{}\n' > "$p"; fi
  git add -- "$p"
done
git -c user.name=qa-probe -c user.email=qa-probe@example.invalid commit -q -m "probe"
printf '## Why\n\nprobe\n\n## Scope\n\nnothing\n' > <scratch>/probe-body.md
echo "=== [$label] scope file: $ref | title: $title | paths: $*"
node scripts/guards/plan-scope.mjs --title "$title" --body-file <scratch>/probe-body.md --base "$base" --head HEAD
echo "exit $?"
git checkout -q --detach 9e9ee4ee5d6281fcbbf7f34e00ecd1b1ec8ef4ca
git status --porcelain
