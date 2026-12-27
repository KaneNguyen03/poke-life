#!/usr/bin/env bash
# loop.sh <version>...: one paced slice run per version.
set -uo pipefail
M=<scratch>/p7; clone=<scratch>/clone
for name in "$@"; do
  [ ! -e "$M/$name.out" ] || continue
  w0=$(date +%s)
  while :; do
    l=$(cut -d' ' -f1 /proc/loadavg); waited=$(( $(date +%s) - w0 ))
    if awk -v l="$l" 'BEGIN{exit !(l <= 10)}' || [ "$waited" -ge 360 ]; then break; fi
    timeout 15 tail -f /dev/null 2>/dev/null
  done
  d="$M/v-$name"; rm -rf -- "$d"; mkdir -p "$d"
  git -C "$clone" archive HEAD scripts/qa | tar -x -C "$d"; cp "$M/slice.sh" "$d/slice.sh"
  python3 -I "$M/mutate.py" "$d" "$name" "$d/slice.sh" || { echo "$name: mutate failed" >> "$M/loop.tsv"; continue; }
  start=$(date -u +%T); s0=$(date +%s)
  (cd "$clone" && QA_HERE="$d/scripts/qa" QA_REPO="$clone" GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid timeout -k 5 900 nice -n 10 bash "$d/slice.sh") > "$M/$name.out" 2>&1
  rc=$?
  printf '%s\t%s\twaited %ss\tload %s\t%ss\texit %s\t%s\n' "$name" "$start" "$waited" "$l" "$(( $(date +%s) - s0 ))" "$rc" "$(tail -n 1 "$M/$name.out" | grep -o 'slice: .*' || tail -n 1 "$M/$name.out")" >> "$M/loop.tsv"
  grep '^FAIL' "$M/$name.out" | cut -c1-220 | sed "s/^/    $name: /" >> "$M/loop.tsv"
done
