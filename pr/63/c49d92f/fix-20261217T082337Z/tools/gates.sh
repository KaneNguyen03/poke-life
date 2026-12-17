#!/usr/bin/env bash
set -u
S=<scratch>
cd <scratch>/clone || exit 1
title="fix(qa): run the save's git from a named environment and confirm the remote holds the commit"
out="$S/out/gates"; mkdir -p "$out"; : > "$S/out/gates.txt"
echo "clone head $(git rev-parse HEAD), changed files: $(git status --porcelain | wc -l)" >> "$S/out/gates.txt"
g() {
  local name="$1"; shift
  while :; do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN{exit !(l <= 6)}' && break; sleep 20; done
  local s rc=0; s=$(date +%s)
  "$@" > "$out/$name.txt" 2>&1 || rc=$?
  printf '%s: exit %s, %s s (%s)\n' "$name" "$rc" "$(( $(date +%s) - s ))" "$(tail -3 "$out/$name.txt" | tr '\n' ' ' | sed -E 's/\x1b\[[0-9;]*m//g' | cut -c1-160)" >> "$S/out/gates.txt"
}
g lint npm run lint
g typecheck npm run typecheck
g unit npm test
g guards-self-test node scripts/guards/guards.test.mjs
g doc-links-self-test node scripts/guards/doc-links.test.mjs
g doc-links node scripts/guards/doc-links.mjs
g plan-scope node scripts/guards/plan-scope.mjs --title "$title" --body-file "$S/body.md"
g pr-title node scripts/guards/pr-title.mjs --title "$title"
g harness-change node scripts/guards/harness-change.mjs
g gitleaks-commits gitleaks git . --log-opts=origin/main..HEAD --redact --no-banner
cat "$S/out/gates.txt"
