#!/usr/bin/env bash
# Builds the save's git environment with the exact lines of the head's save-log.sh (96-114),
# then asks the configured credential helper for github.com. Prints only whether a username and a
# password came back, never their values. Writes nothing to GitHub: `credential fill` asks the
# helper (gh auth git-credential get reads its local login) and contacts no server.
set -euo pipefail
sl="$1"; repo="$2"
unset QA_LOGS_REMOTE GITHUB_ACTIONS
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
url="https://github.com/KaneNguyen03/poke-life.git"
src_lines="$(sed -n '96,114p' "$sl")"
grep -q '^gitc=(env -i' <<<"$src_lines" && grep -q 'credential.helper' <<<"$src_lines" || { echo "lines moved"; exit 9; }
eval "$src_lines"
echo "helper configured: $(tgit config --get credential.helper)"
echo "env passed to git (names only): $(printf '%s\n' "${gitc[@]}" | sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)=.*/\1/p' | tr '\n' ' ')"
rc=0
out="$(printf 'protocol=https\nhost=github.com\npath=KaneNguyen03/poke-life.git\n\n' | tgit credential fill 2>&1)" || rc=$?
u=no; p=no
grep -q '^username=.' <<<"$out" && u=yes
grep -q '^password=.' <<<"$out" && p=yes
echo "credential fill exit $rc: username $u, password $p"
[ "$rc" = 0 ] || sed -E 's/(password|username)=.*/\1=<masked>/' <<<"$out" | head -5
