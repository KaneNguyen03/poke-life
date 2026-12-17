#!/usr/bin/env bash
set -u
S=<scratch>
repo=<checkout>
tree="$S/qalogs-tree"
r="$S/tree-remote.git"; rm -rf "$r"; git init -q --bare "$r"
while :; do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN{exit !(l <= 6)}' && break; sleep 20; done
dest=evals/qa-logs-check/20261217T030000Z
files=$(find "$tree" -type f | wc -l)
s=$(date +%s); rc=0
(cd "$repo" && QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid scripts/qa/save-log.sh "$tree" "$dest") > "$S/out/tree-raw.txt" 2>&1 || rc=$?
e=$(date +%s)
committed=$(git -C "$r" ls-tree -r --name-only "qa-logs:$dest" 2>/dev/null | wc -l)
notkept=$(git -C "$r" show "qa-logs:$dest/not-kept.txt" 2>/dev/null | grep -c '')
refusals=$(grep -cE 'RuleID:|did not report it as read|found a secret|not what the scan read|no scan copy|could not be read' "$S/out/tree-raw.txt")
{
  echo "qa-logs at b0ba2942 (git archive into a scratch folder, every file read-only), saved whole with this head's save-log.sh to a throwaway bare remote"
  echo "1-minute load at start $l; $((e - s)) s; exit $rc"
  echo "files read: $files; committed under $dest: $committed (not-kept.txt included); left out as not text: $notkept; refusal lines: $refusals; read-only files left writable: $(find "$tree" -type f -perm -u+w | wc -l)"
  sed -e "s#$S#<scratch>#g" -e 's#/tmp/[A-Za-z0-9._]*#<tmp>#g' "$S/out/tree-raw.txt" | sed 's/^/    | /'
} > "$S/out/qa-logs-tree.txt"
cat "$S/out/qa-logs-tree.txt" | head -8
