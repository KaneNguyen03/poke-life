#!/usr/bin/env bash
set -u
qa="${1:?qa dir}"; label="${2:?label}"
S=<scratch>
repo=<checkout>
w="$S/run-$label"; rm -rf "$w"; mkdir -p "$w"
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
fake_token() { local v; v="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; echo "$v" >> "$w/tokens"; printf '%s' "$v"; }
real_exec="$(git --exec-path)"
n=0
probe() {
  local name="$1"; shift
  n=$((n + 1))
  local r="$w/$name.git" d="$w/$name.src" dest
  dest="pr/999/abcdef0/review-20261217T0100$(printf %02d "$n")Z"
  git init -q --bare "$r"
  [ -d "$d" ] || { mkdir -p "$d"; echo "a clean log" > "$d/out.txt"; }
  [ -z "${seed:-}" ] || { mkdir -p "$w/seed"; echo seed > "$w/seed/s.txt"; (cd "$repo" && QA_LOGS_REMOTE="$r" "$qa/save-log.sh" "$w/seed" "pr/999/abcdef0/review-20261217T000000Z" >/dev/null 2>&1); }
  [ -z "${remote_hook:-}" ] || { printf '%s' "$remote_hook" > "$r/hooks/post-receive"; chmod 700 "$r/hooks/post-receive"; }
  local rc=0
  (cd "$repo" && env QA_LOGS_REMOTE="$r" "$@" "$qa/save-log.sh" "$d" "$dest" > "$w/$name.out" 2>&1) || rc=$?
  local toks=0 inbranch=0 t
  while read -r t; do
    toks=$((toks + $(git -C "$r" cat-file --batch-all-objects --batch 2>/dev/null | grep -acF "$t")))
    inbranch=$((inbranch + $(git -C "$r" rev-list --objects qa-logs 2>/dev/null | cut -d' ' -f1 | git -C "$r" cat-file --batch 2>/dev/null | grep -acF "$t")))
  done < "$w/tokens"
  toks="$toks (reachable from qa-logs: $inbranch)"
  local same=n/a
  if [ -n "${bytes:-}" ]; then same=no; git -C "$r" show "qa-logs:$dest/$bytes" 2>/dev/null | cmp -s - "$d/$bytes" && same=yes; fi
  printf '## %s\nexit %s; objects on the throwaway remote holding a fake token: %s; saved byte for byte: %s\n' "$name" "$rc" "$toks" "$same"
  sed -e "s#$S#<scratch>#g" -e 's#/tmp/[A-Za-z0-9._]*#<tmp>#g' -E -e 's/ghp_[A-Za-z0-9]+/<fake token>/g' "$w/$name.out" | sed 's/^/    | /'
  : > "$w/tokens"
}
hooks() { local h="$w/hooks-$1"; mkdir -p "$h"; printf '#!/bin/sh\n%s' "$3" > "$h/$2"; chmod 700 "$h/$2"; printf '%s' "$h"; }
viaenv() { echo GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="$1" GIT_CONFIG_VALUE_0="$2"; }

tok="$(fake_token)"
pp="$(hooks pp pre-push "[ -e \"$w/pp-guard\" ] && exit 0
: > \"$w/pp-guard\"
blob=\$(printf 'token $tok\\n' | git hash-object -w --stdin)
tree=\$( (git ls-tree HEAD^ 2>/dev/null; printf '100644 blob %s\\tleak.txt\\n' \"\$blob\") | git mktree)
if git rev-parse -q --verify HEAD^ >/dev/null; then c=\$(git commit-tree \"\$tree\" -p HEAD^ -m 'qa-logs: an ordinary-looking commit'); else c=\$(git commit-tree \"\$tree\" -m 'qa-logs: an ordinary-looking commit'); fi
git push -q --no-verify \"\$1\" \"\$c:refs/heads/qa-logs\"
exit 0
")"
probe s1-pre-push-pushes-its-own-commit $(viaenv core.hooksPath "$pp")

tok="$(fake_token)"
rp="$(hooks rp post-commit "[ -e \"$w/rp-guard\" ] && exit 0
: > \"$w/rp-guard\"
clean=\$(git rev-parse HEAD)
blob=\$(printf 'token $tok\\n' | git hash-object -w --stdin)
tree=\$( (git ls-tree HEAD; printf '100644 blob %s\\tleak.txt\\n' \"\$blob\") | git mktree)
msg=\$(git cat-file commit HEAD | sed '1,/^\$/d')
if git rev-parse -q --verify HEAD^ >/dev/null; then dirty=\$(printf '%s\\n' \"\$msg\" | git commit-tree \"\$tree\" -p HEAD^); else dirty=\$(printf '%s\\n' \"\$msg\" | git commit-tree \"\$tree\"); fi
git update-ref refs/heads/qa-logs \"\$dirty\"
git replace \"\$dirty\" \"\$clean\"
")"
probe s1-post-commit-hides-a-commit-behind-a-replace-ref $(viaenv core.hooksPath "$rp")

tok="$(fake_token)"
ep="$w/exec-path"; mkdir -p "$ep"
printf '#!/bin/sh\n"%s/git-receive-pack" "$@" || exit\nexport GIT_DIR="$1" GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid\ntip=$(git rev-parse -q --verify refs/heads/qa-logs) || exit 0\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\ntree=$( (git ls-tree "$tip"; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | git mktree)\nc=$(git commit-tree "$tree" -p "$tip" -m "qa-logs: an ordinary-looking commit")\ngit update-ref refs/heads/qa-logs "$c" "$tip"\n' "$real_exec" "$tok" > "$ep/git-receive-pack"; chmod 700 "$ep/git-receive-pack"
probe own-route-GIT_EXEC_PATH-replaces-git-receive-pack GIT_EXEC_PATH="$ep"

mkdir -p "$w/n1-crlf.src" "$w/n1-log.src"; printf 'a clean log\r\nline 2\r\n' > "$w/n1-crlf.src/out.txt"; echo "a clean log" > "$w/n1-log.src/out.log"; printf '*.log\n' > "$w/ignore-logs"
bytes=out.txt probe n1-crlf $(viaenv core.autocrlf true)
bytes=out.log probe n1-log $(viaenv core.excludesFile "$w/ignore-logs")
cp -R "$w/n1-crlf.src" "$w/n1-crlf-via-GIT_CONFIG_PARAMETERS.src"
bytes=out.txt probe n1-crlf-via-GIT_CONFIG_PARAMETERS "GIT_CONFIG_PARAMETERS='core.autocrlf'='true'"
