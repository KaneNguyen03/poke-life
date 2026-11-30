#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
mark=.poke-scratch

usage() {
  cat >&2 <<'EOF'
scripts/qa/scratch.sh new                     make a scratch folder (mktemp -d), nothing in it
scripts/qa/scratch.sh new <ref> [--no-merge]  and clone the repository into <folder>/clone at <ref>
                                              (a branch, pull/<n>/head or a full SHA), merged with
                                              origin/main unless --no-merge
scripts/qa/scratch.sh clean <folder>          npm run db:destroy in each clone in <folder>, then
                                              remove <folder>; only a folder this script made
EOF
  exit 2
}

say() { echo "scratch: $*" >&2; }

new() {
  local ref="" merge=1
  while [ $# -gt 0 ]; do
    case "$1" in
      --no-merge) merge=0 ;;
      -*) usage ;;
      *) [ -z "$ref" ] || usage; ref="$1" ;;
    esac
    shift
  done
  [ "$merge" = 1 ] || [ -n "$ref" ] || usage
  local dir
  dir="$(mktemp -d)" || exit 1
  dir="$(cd -P "$dir" && pwd -P)"
  echo "poke-life scratch $dir" > "$dir/$mark"
  echo "folder $dir"
  [ -n "$ref" ] || return 0
  local src="${QA_SCRATCH_REMOTE:-$(git -C "$repo" remote get-url origin)}"
  local c="$dir/clone"
  abandon() { say "$1"; rm -rf -- "$dir"; say "removed $dir"; exit 1; }
  git clone -q "$src" "$c" || abandon "cannot clone $src"
  if ! git -C "$c" fetch -q origin "$ref" 2>/dev/null; then
    local sha
    sha="$(git -C "$repo" rev-parse -q --verify "$ref^{commit}")" || abandon "no ref $ref on $src or in $repo"
    git -C "$c" fetch -q --update-shallow "$repo" "$sha" || abandon "cannot fetch $ref ($sha) from $repo"
  fi
  git -C "$c" checkout -q --detach FETCH_HEAD || abandon "cannot check out $ref"
  echo "clone $c"
  echo "head $(git -C "$c" rev-parse HEAD) ($ref)"
  if [ "$merge" = 1 ]; then
    if ! git -C "$c" -c user.name=scratch -c user.email=scratch@invalid merge -q --no-edit origin/main >"$dir/merge.log" 2>&1; then
      cat "$dir/merge.log" >&2
      abandon "$ref does not merge cleanly with origin/main: the author must merge main first"
    fi
    rm -f -- "$dir/merge.log"
    echo "merged origin/main $(git -C "$c" rev-parse origin/main) -> $(git -C "$c" rev-parse HEAD)"
  else
    echo "not merged with origin/main (--no-merge)"
  fi
  if [ -f "$c/scripts/dev-env.mjs" ]; then
    echo "db project $(cd "$c" && node scripts/dev-env.mjs --get POKE_DB_PROJECT)"
  else
    echo "db project none: this head has no scripts/dev-env.mjs (before #24); start no database in it"
  fi
}

has_destroy() {
  node -e 'process.exit(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).scripts?.["db:destroy"] ? 0 : 1)' "$1/package.json" 2>/dev/null
}

clean() {
  [ $# -eq 1 ] || usage
  local dir="$1"
  case "$dir" in
    /*) ;;
    *) say "refusing $dir: give the absolute path that 'new' printed"; exit 2 ;;
  esac
  case "$dir" in
    *[*?[]*) say "refusing $dir: a pattern, not a path"; exit 2 ;;
  esac
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then say "refusing $dir: not a folder"; exit 2; fi
  local real
  real="$(cd -P "$dir" && pwd -P)"
  if [ "$real" != "${dir%/}" ] || [ "$real" = / ]; then say "refusing $dir: not the path 'new' printed ($real)"; exit 2; fi
  if [ -L "$real/$mark" ] || [ ! -f "$real/$mark" ] || [ "$(cat "$real/$mark")" != "poke-life scratch $real" ]; then
    say "refusing $real: scratch.sh did not make it (no matching $mark)"
    exit 2
  fi
  local c
  for c in "$real"/*/; do
    c="${c%/}"
    [ -d "$c/.git" ] && [ ! -L "$c" ] || continue
    if has_destroy "$c"; then
      echo "npm run db:destroy in $c"
      (cd "$c" && npm run -s db:destroy) || { say "db:destroy failed in $c: $real is kept; remove its database, then run clean again"; exit 1; }
    else
      echo "no db:destroy in $c (before #24): no database removed for it"
    fi
  done
  rm -rf -- "$real" || exit 1
  echo "removed $real"
}

case "${1:-}" in
  new) shift; new "$@" ;;
  clean) shift; clean "$@" ;;
  *) usage ;;
esac
