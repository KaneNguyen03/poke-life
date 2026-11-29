#!/usr/bin/env bash
# save-log.sh <source-dir> <path-in-qa-logs> [message]
#
# Copies a directory of logs into the `qa-logs` branch at <path-in-qa-logs> and pushes it.
# `qa-logs` is an orphan branch that only ever grows: nothing is deleted or rewritten, so a
# link to a file at a commit stays valid for the life of the project, and `main` stays clean.
# Layout (docs/quality/README.md):
#   ci/<YYYY-MM-DD>/<run-id>-<sha7>/          one CI run: JUnit reports, coverage summary, meta
#   pr/<n>/<sha7>/review-<UTC>/               one review run
#   pr/<n>/<sha7>/live-<UTC>/                 one live-scenario run
#   evals/<name>/<UTC>/                       one evaluation run
# Prints the commit and a permanent URL for the folder.
# Refuses a folder that gitleaks flags, or that holds the value of a token in the environment.
# Example: scripts/qa/save-log.sh /tmp/qa14 "pr/14/$(git rev-parse --short=7 HEAD)/review-$(date -u +%Y%m%dT%H%M%SZ)"
set -euo pipefail

src="${1:?source directory}"
dest="${2:?path in qa-logs}"
msg="${3:-qa-logs: add $dest}"
[ -d "$src" ] || { echo "save-log: $src is not a directory" >&2; exit 2; }
if ! [[ "$dest" =~ ^(ci/[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9]+-[0-9a-f]{7}|pr/[0-9]+/[0-9a-f]{7}/(review|live|fix|build)-[0-9TZ]+|evals/[a-z0-9-]+/[0-9TZ]+[a-z0-9-]*)$ ]]; then
  echo "save-log: '$dest' does not follow the layout (see the header of this script)" >&2
  exit 2
fi

for var in ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GH_TOKEN GITHUB_TOKEN; do
  val="${!var:-}"
  if [ ${#val} -gt 8 ] && grep -rqF -- "$val" "$src"; then
    echo "save-log: $src contains the value of \$$var; redact it first" >&2
    exit 1
  fi
done
if command -v gitleaks >/dev/null; then
  gitleaks dir "$src" --no-banner --redact --verbose --log-level error -c "$(dirname "$0")/gitleaks-logs.toml" || { echo "save-log: gitleaks found a secret in $src" >&2; exit 1; }
fi

repo="$(git rev-parse --show-toplevel)"
slug="${GITHUB_REPOSITORY:-$(git -C "$repo" remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')}"
url="https://github.com/$slug.git"
if [ -n "${GH_TOKEN:-}" ] && [ -n "${GITHUB_ACTIONS:-}" ]; then url="https://x-access-token:${GH_TOKEN}@github.com/$slug.git"; fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git -C "$tmp" init -q
git -C "$tmp" remote add origin "$url"
git -C "$tmp" config user.name "${GIT_AUTHOR_NAME:-$(git -C "$repo" config user.name || echo qa-logs)}"
git -C "$tmp" config user.email "${GIT_AUTHOR_EMAIL:-$(git -C "$repo" config user.email || echo qa-logs@users.noreply.github.com)}"
if [ -z "${GITHUB_ACTIONS:-}" ]; then git -C "$tmp" config credential.helper '!gh auth git-credential'; fi

for attempt in 1 2 3 4 5; do
  if git -C "$tmp" fetch -q --depth 1 origin qa-logs 2>/dev/null; then
    git -C "$tmp" checkout -q -B qa-logs FETCH_HEAD
  else
    git -C "$tmp" checkout -q --orphan qa-logs
    printf '# qa-logs\n\nTest, review and live-scenario logs for poke-life. Append-only. Layout and index: docs/quality/README.md on main.\n' > "$tmp/README.md"
  fi
  if [ -e "$tmp/$dest" ]; then echo "save-log: $dest already exists in qa-logs; logs are never overwritten" >&2; exit 1; fi
  mkdir -p "$tmp/$dest"
  cp -R "$src/." "$tmp/$dest/"
  git -C "$tmp" add -A
  git -C "$tmp" commit -q -m "$msg"
  if git -C "$tmp" push -q origin qa-logs 2>/dev/null; then
    sha="$(git -C "$tmp" rev-parse HEAD)"
    echo "saved: $dest"
    echo "commit: $sha"
    echo "url: https://github.com/$slug/tree/$sha/$dest"
    exit 0
  fi
  echo "save-log: push rejected (attempt $attempt), retrying on the new tip" >&2
  rm -rf "${tmp:?}/$dest"
  sleep $((attempt * 2))
done
echo "save-log: could not push after 5 attempts" >&2
exit 1
