#!/usr/bin/env bash
# pairs.sh <qa-dir> <out-dir>: two saves of one destination started together, five times with the same bytes, five with other bytes.
set -uo pipefail
qa="$1"; out="$2"; mkdir -p "$out"
w="$(mktemp -d)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r QA_LOGS_RACE_MS="20000 250 2000"
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE
mkdir -p "$w/a" "$w/b" "$w/c" && echo "one log" > "$w/a/a.txt" && echo "one log" > "$w/b/a.txt" && echo "another log" > "$w/c/a.txt"
: > "$out/summary.txt"
for kind in same other; do
  for i in 1 2 3 4 5; do
    r="$w/$kind$i.git"; git init -q --bare "$r"
    (cd "$w/repo" && QA_LOGS_REMOTE="$r" "$qa/save-log.sh" "$w/a" evals/seed/20261201T000000Z >/dev/null 2>&1)
    second="$w/b"; [ "$kind" = other ] && second="$w/c"
    (cd "$w/repo" && QA_LOGS_REMOTE="$r" "$qa/save-log.sh" "$w/a" "evals/pair/20261225T00000${i}Z" > "$w/$kind$i.1" 2>&1; echo $? > "$w/$kind$i.1.rc") & p1=$!
    (cd "$w/repo" && QA_LOGS_REMOTE="$r" "$qa/save-log.sh" "$second" "evals/pair/20261225T00000${i}Z" > "$w/$kind$i.2" 2>&1; echo $? > "$w/$kind$i.2.rc") & p2=$!
    wait "$p1" "$p2"
    printf '%s %s: exits %s %s; commits on the branch %s (want 2); folder %s; history merges %s; last lines: %s | %s\n' "$kind" "$i" \
      "$(cat "$w/$kind$i.1.rc")" "$(cat "$w/$kind$i.2.rc")" "$(git -C "$r" rev-list --count qa-logs)" \
      "$(git -C "$r" show "qa-logs:evals/pair/20261225T00000${i}Z/a.txt" 2>/dev/null || echo missing)" "$(git -C "$r" rev-list --count --min-parents=2 qa-logs)" \
      "$(tail -n 1 "$w/$kind$i.1" | sed -E 's/[0-9a-f]{40}/<sha>/g' | cut -c1-110)" "$(tail -n 1 "$w/$kind$i.2" | sed -E 's/[0-9a-f]{40}/<sha>/g' | cut -c1-110)" >> "$out/summary.txt"
  done
done
rm -rf "$w"
