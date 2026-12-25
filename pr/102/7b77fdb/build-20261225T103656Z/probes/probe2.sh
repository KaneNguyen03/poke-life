#!/usr/bin/env bash
# probe2.sh <dir> <workers> <trials>: each trial, workers race save-log's way into an empty bare repo until each lands; keeps stderr of every failed push
d="$1"
export GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
for tr in $(seq 1 "$3"); do
  git init -q --bare "$d/r$tr.git"
  pids=()
  for w in $(seq 1 "$2"); do
    ( g() { git -C "$d/t$tr-$w" -c core.hooksPath=/dev/null "$@"; }
      mkdir "$d/t$tr-$w"; g init -q --template=; g remote add origin "$d/r$tr.git"
      for a in $(seq 1 60); do
        if g fetch -q --depth 1 origin qa-logs 2>/dev/null; then g checkout -q -B qa-logs FETCH_HEAD
        elif [ "$a" -gt 1 ]; then sleep 0.$((RANDOM % 5)); continue
        else g checkout -q --orphan qa-logs; printf 'readme\n' > "$d/t$tr-$w/README.md"; fi
        mkdir -p "$d/t$tr-$w/e/$w"; echo "log $w" > "$d/t$tr-$w/e/$w/a.txt"
        g add -A; g commit -q --no-verify -m "w $w"; sha=$(g rev-parse HEAD)
        if g push -q --no-verify origin "$sha:refs/heads/qa-logs" 2> "$d/err-$tr-$w-$a"; then rm -f "$d/err-$tr-$w-$a"; break; fi
        rm -rf "$d/t$tr-$w/e/$w"; sleep 0.$((RANDOM % 5))
      done ) &
    pids+=($!)
  done
  wait "${pids[@]}"
  echo "trial $tr landed $(git -C "$d/r$tr.git" rev-list --count qa-logs)"
done
