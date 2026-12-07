#!/usr/bin/env bash
set -uo pipefail
cd /tmp/tmp.w4iPIPuJhh/clone
re='([0-9]{1,3}[.]){3}[0-9]{1,3}|ts[.]net|allure-docker|https?://|:[0-9]{4,5}([^0-9]|$)|ghp_|token|passw'
echo '$ git rev-list origin/main..HEAD   (8 commits; the merge f59df52 adds no lines of its own)'
git rev-list origin/main..HEAD
echo
echo "\$ each commit's added lines and message, scanned for: $re   (prints commit, file and line only)"
for c in $(git rev-list origin/main..HEAD); do
  n=$(git show --format= --unified=0 "$c" | grep -c '^+[^+]')
  hits=$(git show --format= --unified=0 "$c" | awk -v c="${c:0:7}" -v re="$re" '/^\+\+\+ /{f=$2} /^@@/{split($3,a,/[+,]/); n=a[2]-1} /^\+[^+]/{n++; if ($0 ~ re) print c, f, n}')
  m=$(git log -1 --format=%B "$c" | grep -cE "$re")
  echo "${c:0:7}: $n added lines; matches in added lines: ${hits:-none}; matching message lines: $m"
done
