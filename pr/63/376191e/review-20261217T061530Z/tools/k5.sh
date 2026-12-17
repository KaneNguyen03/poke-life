#!/usr/bin/env bash
set -uo pipefail
. <scratch>/work/lib.sh
for which in main head; do
  r="$(newremote k5-$which)"; seedremote "$r"; okc=0; land=0; tot=0
  for round in 1 2 3 4 5; do
    d1="pr/9/abcdef0/fix-20261217T7${round}0001Z"; d2="pr/9/abcdef0/fix-20261217T7${round}0002Z"
    ( cd "$caller" && env QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/$which/scripts/qa/save-log.sh" "$P/logs" "$d1" > "$P/k5a" 2>&1; echo $? > "$P/k5a.rc" ) &
    pa=$!
    ( cd "$caller" && env QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/$which/scripts/qa/save-log.sh" "$P/logs" "$d2" > "$P/k5b" 2>&1; echo $? > "$P/k5b.rc" ) &
    pb=$!
    wait "$pa" "$pb"
    [ "$(cat "$P/k5a.rc")$(cat "$P/k5b.rc")" = 00 ] && okc=$((okc + 1))
    for d in "$d1" "$d2"; do git -C "$r" cat-file -e "qa-logs:$d" 2>/dev/null && land=$((land + 1)); done
    retried=$(cat "$P/k5a" "$P/k5b" | grep -c 'push rejected (attempt')
    echo "K5 [$which] round $round: two saves at once: exits $(cat "$P/k5a.rc") $(cat "$P/k5b.rc"), push-rejected-then-retried lines $retried; other lines: $(cat "$P/k5a" "$P/k5b" | grep -vE '^(saved|commit|url|save-log: push rejected)' | mask | tr '\n' ' ')"
  done
  echo "K5 [$which] rounds with both exit 0: $okc/5; folders landed: $land/10; commits on the remote: $(git -C "$r" rev-list --count qa-logs)"
done
