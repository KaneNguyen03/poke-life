#!/usr/bin/env bash
# no-env-files.sh [<git-dir-or-worktree>]: fails when an env file is tracked: `.env`, `.env.*`
# (except `.env.example`), `*.env` or `.envrc`, at any depth. Prevents what v1's frontend did: a
# tracked .env changed in 10 commits (inventory §6).
set -euo pipefail
cd "${1:-.}"
found="$(git ls-files | grep -E '(^|/)(\.env(\.[^/]+)?|[^/]+\.env|\.envrc)$' | grep -vE '(^|/)\.env\.example$' || true)"
if [ -n "$found" ]; then
  printf '%s\n' "$found"
  echo "::error::An env file is tracked. Remove it with git rm --cached, and rotate anything it held."
  exit 1
fi
echo "no tracked env file"
