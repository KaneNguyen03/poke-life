#!/usr/bin/env bash
# pairs.sh <label> <scripts/qa dir>: two real saves of one folder started together, one with a.txt,
# one with a.txt and b.txt; the folder must hold one save's files, never a mix made in two commits.
label="$1"; here="$2"; L="$(cd "$(dirname "$0")/.." && pwd)"; w="$(mktemp -d "$L/pr.XXXXXX")"; trap 'rm -rf "$w"' EXIT
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
mkdir -p "$w/part" "$w/full"; echo a | tee "$w/part/a.txt" > "$w/full/a.txt"; echo b > "$w/full/b.txt"; git init -q --bare "$w/r.git"
sv() { (ulimit -v 8388608; cd "$REPO" && QA_LOGS_REMOTE="$w/r.git" QA_LOGS_RACE_MS="60000 200 800" nice -n 10 timeout -k 5 600 "$here/save-log.sh" "$1" "$2" > "$3" 2>&1); echo $? >> "$3"; }
sv "$w/part" evals/seed/20261229T000000Z "$w/s"
for i in $(seq 10 24); do d="evals/pair/20261229T0000${i}Z"
  sv "$w/part" "$d" "$w/p" & a=$!; sv "$w/full" "$d" "$w/f" & b=$!; wait $a $b
  echo "$label pair $i part=$(tail -n 1 "$w/p") full=$(tail -n 1 "$w/f") lost=$(cat "$w/p" "$w/f" | grep -c 'push rejected') holds=$(git -C "$w/r.git" ls-tree --name-only "qa-logs:$d" | paste -sd +) commits=$(git -C "$w/r.git" rev-list --count qa-logs -- "$d")"
done
