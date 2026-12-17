#!/usr/bin/env bash
W=<scratch>/work
P="$W/p"
mkdir -p "$P"
GITBIN="$(command -v git)"
caller="$W/caller"
if [ ! -d "$caller/.git" ]; then
  git init -q "$caller"
  git -C "$caller" remote add origin https://github.com/KaneNguyen03/poke-life.git
fi
fake_token() { local v; v="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; echo "$v" >> "$W/tokens"; printf '%s' "$v"; }
held_by() { git -C "$1" cat-file --batch-all-objects --batch 2>/dev/null | grep -acF -f "$W/tokens" || true; }
newremote() { rm -rf "$P/$1.git"; git init -q --bare "$P/$1.git"; printf '%s' "$P/$1.git"; }
seedremote() { local r="$1" s; s="$(mktemp -d "$P/seed.XXXXXX")"; echo seed > "$s/seed.txt"
  (cd "$caller" && env -u GIT_CONFIG_COUNT QA_LOGS_REMOTE="$r" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid bash "$W/head/scripts/qa/save-log.sh" "$s" "pr/9/abcdef0/fix-20261217T000000Z" >/dev/null 2>&1); rm -rf "$s"; }
# run_save <main|head> <remote> <src> <dest> [VAR=value ...] : prints exit code; output in $P/out
run_save() {
  local which="$1" remote="$2" src="$3" dest="$4"; shift 4
  (cd "$caller" && env QA_LOGS_REMOTE="$remote" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid "$@" bash "$W/$which/scripts/qa/save-log.sh" "$src" "$dest") > "$P/out" 2>&1
  echo $?
}
same_tree() {
  local remote="$1" src="$2" dest="$3" f bad=0
  while IFS= read -r -d '' f; do
    git -C "$remote" cat-file blob "qa-logs:$dest/$f" 2>/dev/null | cmp -s - "$src/$f" || bad=$((bad + 1))
  done < <(cd "$src" && find . -type f -printf '%P\0')
  echo "$bad"
}
mask() { sed -E 's/ghp_[A-Za-z0-9]{36}/ghp_<fake, masked>/g; s#/tmp/tmp\.[A-Za-z0-9]+#<scratch>#g; s#/home/[a-z0-9_-]+#<home>#g; s#(127\.0\.0\.1|localhost):[0-9]+#\1:<port>#g'; }
