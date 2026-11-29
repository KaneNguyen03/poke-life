#!/usr/bin/env bash
# archive-pr.sh <pr> [<pr> ...]
#
# Archives every QA review of each pull request that is not on qa-logs yet (archive-review.sh),
# so that no review depends on someone remembering to keep it. Run by the qa-log workflow when a
# pull request merges into main, and by hand to backfill.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
tree="$(gh api "repos/$repo/git/trees/qa-logs?recursive=1" --jq '.tree[].path' 2>/dev/null || true)"
for pr in "$@"; do
  gh api --paginate "repos/$repo/pulls/$pr/reviews" --jq '.[] | select(.body | test("review"; "i")) | "\(.id) \(.commit_id) \(.submitted_at)"' |
    while read -r id sha at; do
      stamp="$(date -u -d "$at" +%Y%m%dT%H%M%SZ)"
      dest="pr/$pr/${sha:0:7}/review-$stamp"
      if grep -qx "$dest" <<<"$tree"; then echo "kept already: $dest"; continue; fi
      "$here/archive-review.sh" "$pr" "$id" | grep -E '^(saved|url):' || { echo "archive-pr: review $id on #$pr was not saved" >&2; exit 1; }
    done
done
