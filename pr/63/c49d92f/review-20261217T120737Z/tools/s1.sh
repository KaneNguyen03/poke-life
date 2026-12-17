#!/usr/bin/env bash
# S1 of the re-review: the confirmation's retry and the "already there, byte for byte" rule.
# Throwaway bare remotes in the scratch folder only; fake tokens made at run time.
set -uo pipefail
. <scratch>/work/lib.sh
OUT="$P/s1.txt"; : > "$OUT"
log() { printf '%s\n' "$*" | mask | tee -a "$OUT"; }
D=pr/9/abcdef0/fix-20261217T100000Z
mkdir -p "$P/two" && printf 'a log\n' > "$P/two/a.txt" && printf 'another log\n' > "$P/two/b.txt"
ID=(GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid)
# plant <remote> <message> <setup-cmd>: commits a folder at $D on the remote's qa-logs directly, as another writer would
plant() {
  local r="$1" m="$2" w; w="$(mktemp -d "$P/plant.XXXXXX")"
  git clone -q -b qa-logs "$r" "$w/c" 2>/dev/null
  mkdir -p "$w/c/$D"; cp "$P/two/a.txt" "$P/two/b.txt" "$w/c/$D/"
  (cd "$w/c" && eval "$3")
  git -C "$w/c" add -A && env "${ID[@]}" git -C "$w/c" -c core.hooksPath=/dev/null commit -q -m "$m" && git -C "$w/c" push -q origin qa-logs
  rm -rf "$w"
}
count() { git -C "$1" rev-list --count qa-logs; }
lines() { grep -v '^url:' "$P/out" | mask | tr '\n' ' '; }

log "## K4: the push lands, then the file remote is gone (a symlink the post-receive hook removes)"
for which in prev head; do
  real="$(newremote k4-$which)"; seedremote "$real"; link="$P/k4-$which-link.git"; rm -f "$link"; ln -s "$real" "$link"
  printf '#!/bin/sh\nrm -f "%s"\n' "$link" > "$real/hooks/post-receive"; chmod 700 "$real/hooks/post-receive"
  s=$SECONDS; rc="$(run_save $which "$link" "$P/two" "$D")"; el=$((SECONDS - s))
  log "K4 [$which] exit $rc after ${el}s; folder on the remote: $(git -C "$real" cat-file -e "qa-logs:$D" 2>/dev/null && echo yes || echo no); says: $(lines)"
  rm -f "$real/hooks/post-receive"; ln -s "$real" "$link"; before="$(count "$real")"
  rc="$(run_save $which "$link" "$P/two" "$D")"
  log "K4 [$which] the same save again: exit $rc; new commits on the remote: $(( $(count "$real") - before )); says: $(lines)"
  rm -f "$link"
done

log ""
log "## the rule: the folder exists on the remote; this run saves the folder a.txt + b.txt"
case_run() {
  local id="$1" desc="$2" m="$3" setup="$4" src="${5:-$P/two}"
  local r; r="$(newremote rule-$id)"; seedremote "$r"; plant "$r" "$m" "$setup"
  local before; before="$(count "$r")"; local tip; tip="$(git -C "$r" rev-parse qa-logs)"
  local rc; rc="$(run_save head "$r" "$src" "$D")"
  local pr; pr="$(sed -n 's/^commit: //p' "$P/out")"
  log "$id $desc: exit $rc; new commits $(( $(count "$r") - before )); printed commit is the remote tip: $([ "$pr" = "$tip" ] && echo yes || echo "${pr:-none}"); fake-token objects $(held_by "$r"); says: $(lines)"
}
case_run R-same "same bytes, made by another writer (other author, other message)" "someone else's commit" ":"
case_run R-byte "a.txt differs by one byte" "x" "printf 'a log!\n' > $D/a.txt"
case_run R-more "one file more on the remote" "x" "printf 'more\n' > $D/c.txt"
case_run R-fewer "one file fewer on the remote" "x" "rm $D/b.txt"
case_run R-mode "same bytes, a.txt executable on the remote" "x" "chmod 755 $D/a.txt"
case_run R-crlf "same text, a.txt with CRLF on the remote" "x" "printf 'a log\r\n' > $D/a.txt"
tok="$(fake_token)"; mkdir -p "$P/tokfolder" && printf 'token %s\n' "$tok" > "$P/tokfolder/a.txt" && printf 'another log\n' > "$P/tokfolder/b.txt"
case_run R-token "the remote already holds this very folder, and it holds a fake token" "planted" "printf 'token %s\n' $tok > $D/a.txt" "$P/tokfolder"
mkdir -p "$P/withpng" && cp "$P/two/a.txt" "$P/two/b.txt" "$P/withpng/" && base64 -d <<<'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' > "$P/withpng/shot.png"
r="$(newremote rule-png)"; seedremote "$r"; run_save head "$r" "$P/withpng" "$D" > /dev/null; before="$(count "$r")"
rc="$(run_save head "$r" "$P/withpng" "$D")"
log "R-png the same folder with a binary left out, saved twice: second exit $rc; new commits $(( $(count "$r") - before )); says: $(lines)"

log ""
log "## two identical saves to one folder at once, three rounds"
for round in 1 2 3; do
  r="$(newremote twin-$round)"; seedremote "$r"; before="$(count "$r")"
  ( cd "$caller" && env QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/head/scripts/qa/save-log.sh" "$P/two" "$D" > "$P/tw-a" 2>&1; echo $? > "$P/tw-a.rc" ) & pa=$!
  ( cd "$caller" && env QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/head/scripts/qa/save-log.sh" "$P/two" "$D" > "$P/tw-b" 2>&1; echo $? > "$P/tw-b.rc" ) & pb=$!
  wait "$pa" "$pb"
  log "twin round $round: exits $(cat "$P/tw-a.rc") $(cat "$P/tw-b.rc"); new commits $(( $(count "$r") - before )); byte-for-byte lines $(cat "$P/tw-a" "$P/tw-b" | grep -c 'byte for byte as scanned'); push-rejected lines $(cat "$P/tw-a" "$P/tw-b" | grep -c 'push rejected')"
done

log ""
log "## N3 and nothing changed"
for which in prev head; do
  s="$P/s/allign"; rm -rf "$s"; mkdir -p "$s"; printf '*\n' > "$s/.gitignore"; printf 'an honest log\n' > "$s/a.txt"
  r="$(newremote ign-$which)"; seedremote "$r"; rc="$(run_save $which "$r" "$s" pr/9/abcdef0/fix-20261217T100001Z)"
  log "N3 [$which] folder whose own .gitignore is '*': exit $rc; says: $(lines)"
  r="$(newremote qlog-$which)"; seedremote "$r"; run_save $which "$r" "$P/two/a.txt" qa-log.md QA_LOGS_REPLACE=qa-log.md > /dev/null; before="$(count "$r")"
  rc="$(run_save $which "$r" "$P/two/a.txt" qa-log.md QA_LOGS_REPLACE=qa-log.md)"
  log "N3 [$which] qa-log.md regenerated with the same content: exit $rc; new commits $(( $(count "$r") - before )); says: $(lines)"
  printf 'changed\n' > "$P/qlog2"; rc="$(run_save $which "$r" "$P/qlog2" qa-log.md QA_LOGS_REPLACE=qa-log.md)"
  log "N3 [$which] qa-log.md regenerated with new content: exit $rc; says: $(lines)"
done
echo done
