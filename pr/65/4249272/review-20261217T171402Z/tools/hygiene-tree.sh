#!/usr/bin/env bash
# usage: hygiene-tree.sh <repo> <rev> <path>   prints file:line and pattern name of each hit, never the text
set -uo pipefail
repo="$1"; rev="$2"; path="$3"
pats=(
  'private-ipv4:(^|[^0-9.])(10\.[0-9]+\.[0-9]+\.[0-9]+|192\.168\.[0-9]+\.[0-9]+|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]+\.[0-9]+|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+)([^0-9]|$)'
  'localhost-port:(localhost|127\.0\.0\.1|0\.0\.0\.0):[0-9]{2,5}'
  'home-path:/home/[a-z]'
  'tmp-path:/tmp/tmp\.'
  'tmp-any:/tmp/[A-Za-z0-9._-]+'
  'users-path:/Users/'
  'orca-path:orca/workspaces'
  'token-gh:(ghp|gho|ghu|ghs|ghr|ghh|github_pat)_[A-Za-z0-9_]{20,}'
  'token-generic:(sk|pk|xox[bap]|AKIA)[-_][A-Za-z0-9]{16,}'
  'scope-param:[?&;]scope=[A-Za-z0-9_]{8,}'
  'coderabbit-link:app\.coderabbit\.ai'
  'internal-host:\.(internal|lan|corp)([^a-z]|$)'
  'codebox:codebox'
  'db-port:POKE_DB_PORT=[0-9]+|PORT=[0-9]{4,5}'
)
for p in "${pats[@]}"; do
  name=${p%%:*}; re=${p#*:}
  git -C "$repo" grep -nE "$re" "$rev" -- "$path" | cut -d: -f2,3 | sed "s/\$/ $name/"
done
