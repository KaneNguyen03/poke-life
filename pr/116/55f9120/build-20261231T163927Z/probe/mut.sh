#!/usr/bin/env bash
# mut.sh <test-file> <tag> <blocks> <mutant>...
S="$(cd "$(dirname "$0")/.." && pwd)"; f=$1 tag=$2 b=$3; shift 3
for m in "$@"; do
  d="$S/repo/m/$tag-$m"; mkdir -p "$S/repo/m"; [ ! -e "$d" ] || rm -r "$d"
  python3 -I "$S/probe/mutate.py" "$S/repo/scripts/qa" "$d" "$m" && LOG=$tag "$S/probe/run.sh" "$tag-$m" "$f" "$d" "$b"
done
