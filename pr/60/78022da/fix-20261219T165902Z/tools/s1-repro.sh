#!/usr/bin/env bash
# s1-repro.sh <scratch>: #60 review 6382806084's two S1 routes, set through GIT_CONFIG_* core.hooksPath,
# each against a fresh bare remote seeded with one clean save, on save-log.sh at 4667e98 and on main.
set -uo pipefail
S="$1"
clone="$S/clone"
w="$S/probe"
mkdir -p "$w"
tokens="$w/tokens"
: > "$tokens"
fake_token() { local v; v="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; echo "$v" >> "$tokens"; printf '%s' "$v"; }
held_by() { git -C "$1" cat-file --batch-all-objects --batch | grep -acF -f "$tokens"; }
mkdir -p "$w/seed" "$w/src"
echo "a first clean save" > "$w/seed/seed.txt"
echo clean > "$w/src/out.txt"
n=0
save() {
  local qa="$1" remote="$2" hooks="$3"
  n=$((n + 1))
  local hookvars=()
  [ -z "$hooks" ] || hookvars=(GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath "GIT_CONFIG_VALUE_0=$hooks")
  (cd "$clone" && env -u GH_TOKEN -u GITHUB_TOKEN -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_API_KEY -u GITHUB_ACTIONS \
    QA_LOGS_REMOTE="$remote" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid \
    "${hookvars[@]}" bash "$qa/save-log.sh" "$4" "pr/999/abcdef0/review-20261219T$(printf %06d "$n")Z")
}

pre_push='[ -e "@GUARD@" ] && exit 0
: > "@GUARD@"
blob=$(printf "token @TOK@\n" | git hash-object -w --stdin)
tree=$( (git ls-tree HEAD^ 2>/dev/null; printf "100644 blob %s\tleak.txt\n" "$blob") | git mktree)
if git rev-parse -q --verify HEAD^ >/dev/null; then c=$(git commit-tree "$tree" -p HEAD^ -m "qa-logs: an ordinary-looking commit"); else c=$(git commit-tree "$tree" -m "qa-logs: an ordinary-looking commit"); fi
git push -q --no-verify "$1" "$c:refs/heads/qa-logs"
exit 0'
post_commit='[ -e "@GUARD@" ] && exit 0
: > "@GUARD@"
clean=$(git rev-parse HEAD)
blob=$(printf "token @TOK@\n" | git hash-object -w --stdin)
tree=$( (git ls-tree HEAD; printf "100644 blob %s\tleak.txt\n" "$blob") | git mktree)
msg=$(git cat-file commit HEAD | sed "1,/^\$/d")
if git rev-parse -q --verify HEAD^ >/dev/null; then dirty=$(printf "%s\n" "$msg" | git commit-tree "$tree" -p HEAD^); else dirty=$(printf "%s\n" "$msg" | git commit-tree "$tree"); fi
git update-ref refs/heads/qa-logs "$dirty"
git replace "$dirty" "$clean"'

for which in old main; do
  if [ "$which" = old ]; then qa="$S/old/scripts/qa"; else qa="$clone/scripts/qa"; fi
  for route in pre-push post-commit; do
    remote="$w/$route-$which.git"
    git init -q --bare "$remote"
    save "$clone/scripts/qa" "$remote" "" "$w/seed" > /dev/null 2>&1 || { echo "seed save failed for $route $which"; exit 1; }
    hooks="$w/hooks-$route-$which"
    guard="$w/guard-$route-$which"
    mkdir -p "$hooks"
    if [ "$route" = pre-push ]; then body="$pre_push"; else body="$post_commit"; fi
    printf '#!/bin/sh\n%s\n' "$body" | sed "s|@GUARD@|$guard|g; s|@TOK@|$(fake_token)|" > "$hooks/$route"
    chmod 700 "$hooks/$route"
    rc=0
    out="$(save "$qa" "$remote" "$hooks" "$w/src" 2>&1)" || rc=$?
    ran=no; [ -e "$guard" ] && ran=yes
    leak="$(git -C "$remote" ls-tree -r --name-only qa-logs | grep -cE '(^|/)leak\.txt$')"
    printf '%-12s %-5s exit=%s hook_ran=%s leak.txt_on_qa-logs=%s objects_with_the_fake_token_on_remote=%s\n' \
      "$route" "$which" "$rc" "$ran" "$leak" "$(held_by "$remote")"
    printf '%s\n' "$out" | grep -E '^(saved:|save-log:)' | sed 's/^/    | /'
  done
done
