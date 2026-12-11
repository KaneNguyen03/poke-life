#!/usr/bin/env bash
# Scope-guard probes on throwaway local commits in the scratch clone; never pushed.
# usage: probe.sh <scope-file-ref: HEAD|origin/main> <label> <title> <scope-names|-> <path>...
set -u
clone=<scratch>/clone
cd "$clone" || exit 2
ref=$1; label=$2; title=$3; names=$4; shift 4
head=8cee5fb834546645c7fa57a4b20136dfcd1fc35a
base=$head
git checkout -q --detach "$head"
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
{
  printf '## Why\n\nprobe\n\n## Scope\n\n'
  if [ "$names" = all ]; then for p in "$@"; do printf -- '- `%s`: probe\n' "$p"; done; else printf 'nothing\n'; fi
} > <scratch>/probe-body.md
echo "=== [$label] scope file: $ref | title: $title | named in Scope: $names | paths: $*"
node scripts/guards/plan-scope.mjs --title "$title" --body-file <scratch>/probe-body.md --base "$base" --head HEAD
echo "exit $?"
git checkout -q --detach "$head"
git status --porcelain
