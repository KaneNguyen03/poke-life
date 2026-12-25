#!/usr/bin/env bash
# pushprobe.sh <dir> <workers> <rounds>: workers fetch, commit and push to one bare repo; every failed push's stderr is kept
d="$1"; export GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
git init -q --bare "$d/r.git"
pids=()
for w in $(seq 1 "$2"); do
  ( git init -q "$d/w$w"; cd "$d/w$w" || exit; git remote add origin "$d/r.git"
    for r in $(seq 1 "$3"); do
      if git fetch -q --depth 1 origin qa-logs 2>>"$d/fetch.err"; then git checkout -q -B qa-logs FETCH_HEAD; else git checkout -q --orphan "o$r" 2>/dev/null; fi
      echo "$w $r" > "f$w-$r"; git add -A; git commit -q -m "$w $r"
      git push -q origin "HEAD:refs/heads/qa-logs" 2>"$d/err-$w-$r" && rm -f "$d/err-$w-$r"
    done ) &
  pids+=($!)
done
wait "${pids[@]}"
