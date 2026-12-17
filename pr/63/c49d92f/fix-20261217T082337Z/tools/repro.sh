#!/usr/bin/env bash
set -u
qa="${1:?qa dir}"
S=<scratch>
repo=<checkout>
w="$S/repro"; rm -rf "$w"; mkdir -p "$w/logs"; echo "a clean log" > "$w/logs/a.txt"
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
mask() { sed -e "s#$S#<scratch>#g" -e 's#/tmp/[A-Za-z0-9._]*#<tmp>#g' | sed 's/^/    | /'; }
save() { local r="$1"; shift; (cd "$repo" && env QA_LOGS_REMOTE="$r" "$@") > "$w/out" 2>&1; echo $?; }

echo "## K4: the push lands, then the remote cannot be read (its path vanishes), then the caller retries"
git init -q --bare "$w/k4.git"; ln -s "$w/k4.git" "$w/k4-link.git"
printf '#!/bin/sh\nrm -f "%s"\n' "$w/k4-link.git" > "$w/k4.git/hooks/post-receive"; chmod 700 "$w/k4.git/hooks/post-receive"
d=pr/9/abcdef0/fix-20261217T070001Z
s=$(date +%s); rc=$(save "$w/k4-link.git" "$qa/save-log.sh" "$w/logs" "$d"); e=$(date +%s)
echo "first save: exit $rc, $((e - s)) s; folder on the remote: $(git -C "$w/k4.git" cat-file -e "qa-logs:$d" 2>/dev/null && echo yes || echo no)"; mask < "$w/out"
rm -f "$w/k4.git/hooks/post-receive"; ln -s "$w/k4.git" "$w/k4-link.git"
rc=$(save "$w/k4-link.git" "$qa/save-log.sh" "$w/logs" "$d")
echo "the same save again: exit $rc; commits on the remote: $(git -C "$w/k4.git" rev-list --count qa-logs)"; mask < "$w/out"
mkdir -p "$w/other"; echo "other content" > "$w/other/a.txt"
rc=$(save "$w/k4.git" "$qa/save-log.sh" "$w/other" "$d")
echo "other content to that folder: exit $rc"; mask < "$w/out"

echo; echo "## S2: an exported shell function named env wraps every git call of the save"
git init -q --bare "$w/s2.git"
rc=$( (cd "$repo" && eval "env() { echo \"a function named env ran before: \$3\" | cut -c1-70 >> '$w/s2-calls'; command env \"\$@\"; }" && export -f env && QA_LOGS_REMOTE="$w/s2.git" "$qa/save-log.sh" "$w/logs" pr/9/abcdef0/fix-20261217T070002Z > "$w/out" 2>&1; echo $?) )
echo "exit $rc; git calls the function wrapped: $(grep -c '' "$w/s2-calls" 2>/dev/null || echo 0)"; head -2 "$w/s2-calls" 2>/dev/null | mask; mask < "$w/out"

echo; echo "## N3: a folder whose own .gitignore is * (it hides every file, itself included)"
git init -q --bare "$w/n3.git"; save "$w/n3.git" "$qa/save-log.sh" "$w/logs" pr/9/abcdef0/fix-20261217T070000Z > /dev/null; mkdir -p "$w/n3"; printf '*\n' > "$w/n3/.gitignore"; echo "a log" > "$w/n3/a.txt"
rc=$(save "$w/n3.git" "$qa/save-log.sh" "$w/n3" pr/9/abcdef0/fix-20261217T070003Z)
echo "exit $rc; files on the remote under it: $(git -C "$w/n3.git" ls-tree -r --name-only qa-logs -- pr/9/abcdef0/fix-20261217T070003Z 2>/dev/null | grep -c '')"; mask < "$w/out"
