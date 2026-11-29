#!/usr/bin/env bash
# extract-base.sh <base-rev> <dest> [<head-rev>]
#
# Writes the guards a PR is judged by into <dest>: scripts/guards/, docs/process/plan-scope.json
# and .gitleaks.toml as they are at the PR's base commit, so a PR cannot weaken the checks on
# itself by editing them. When the base has no guards yet (the PR that introduces them), the
# head's copy is used and a warning says so. A PR that deletes the guards is still judged by the
# base's copy. Self-test: node scripts/guards/guards.test.mjs (the "extract-base" tests).
set -euo pipefail
base="${1:?base revision}"; dest="${2:?destination}"; head="${3:-HEAD}"
files=(scripts/guards docs/process/plan-scope.json .gitleaks.toml)
mkdir -p "$dest"
if git cat-file -e "$base:scripts/guards/plan-scope.mjs" 2>/dev/null; then
  present=(); for f in "${files[@]}"; do git cat-file -e "$base:$f" 2>/dev/null && present+=("$f"); done
  git archive "$base" "${present[@]}" | tar -x -C "$dest"
  echo "guards: from the base commit $base"
elif git cat-file -e "$head:scripts/guards/plan-scope.mjs" 2>/dev/null; then
  present=(); for f in "${files[@]}"; do git cat-file -e "$head:$f" 2>/dev/null && present+=("$f"); done
  git archive "$head" "${present[@]}" | tar -x -C "$dest"
  echo "::warning::guards: the base commit has none; this PR's own copy runs"
else
  echo "::error::guards: neither the base nor the head has scripts/guards" >&2
  exit 1
fi
