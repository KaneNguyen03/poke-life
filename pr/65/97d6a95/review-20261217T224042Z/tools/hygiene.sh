#!/usr/bin/env bash
# usage: hygiene.sh commits <repo> <range> <workdir> | tree <repo> <rev> <path> | file <file>
# prints commit, file:line and pattern name of each hit, never the text
set -uo pipefail
pats=(
  'private-ipv4:(^|[^0-9.])(10\.[0-9]+\.[0-9]+\.[0-9]+|192\.168\.[0-9]+\.[0-9]+|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]+\.[0-9]+|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+)([^0-9]|$)'
  'localhost-port:(localhost|127\.0\.0\.1|0\.0\.0\.0):[0-9]{2,5}'
  'home-path:/home/[a-z]'
  'tmp-path:/tmp/[A-Za-z0-9._-]{3,}'
  'users-path:/Users/'
  'orca-path:orca/workspaces'
  'token-gh:(ghp|gho|ghu|ghs|ghr|ghh|github_pat)_[A-Za-z0-9_]{20,}'
  'token-generic:(sk|pk|xox[bap]|AKIA)[-_][A-Za-z0-9]{16,}'
  'scope-param:[?&;]scope=[A-Za-z0-9_]{8,}'
  'coderabbit-link:app\.coderabbit\.ai'
  'email:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}'
  'internal-host:\.(internal|lan|corp)([^a-z]|$)'
  'codebox:codebox'
)
scan() { # label file(with "loc<TAB>text" lines)
  for p in "${pats[@]}"; do
    name=${p%%:*}; re=${p#*:}
    cut -f2- "$2" | grep -nE "$re" | cut -d: -f1 | while read -r i; do echo "$1 $(sed -n "${i}p" "$2" | cut -f1) $name"; done
  done
}
case "$1" in
  commits)
    repo="$2"; range="$3"; wd="$4"
    for c in $(git -C "$repo" rev-list --no-merges "$range"); do
      s=${c:0:7}
      git -C "$repo" log -1 --format='%B%n%an <%ae>%n%cn <%ce>' "$c" | awk '{print "message:" NR "\t" $0}' > "$wd/msg"; scan "$s" "$wd/msg"
      git -C "$repo" show --format= --unified=0 "$c" | awk '/^\+\+\+ /{f=substr($0,7); next} /^@@/{split($3,a,/[+,]/); l=a[2]-1; next} /^\+/{l++; print f ":" l "\t" substr($0,2)}' > "$wd/add"; scan "$s" "$wd/add"
    done; rm -f "$wd/msg" "$wd/add" ;;
  tree)
    for p in "${pats[@]}"; do name=${p%%:*}; re=${p#*:}; git -C "$2" grep -nE "$re" "$3" -- "$4" | cut -d: -f2,3 | sed "s/\$/ $name/"; done ;;
  file)
    awk '{print "line:" NR "\t" $0}' "$2" > "$2.loc"; scan "$(basename "$2")" "$2.loc"; rm -f "$2.loc" ;;
esac
