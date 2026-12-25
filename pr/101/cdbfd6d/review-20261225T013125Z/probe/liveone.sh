#!/usr/bin/env bash
# liveone.sh <label> <job> [VAR=value ...] : livejob + scan of every request that arrived during it
S=<S>
cd "$S/probe"
touch "$S/probe/.since"; sleep 0.01
bash livejob.sh "$@"
for f in $(find "$S/probe" -maxdepth 1 -name '*-req-*.raw' -newer "$S/probe/.since" | sort); do
  echo "  request ${f##*/}:"; bash livescan.sh "$f"; cp "$f" "$S/probe/live/$1/"
done
