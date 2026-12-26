#!/usr/bin/env bash
# archive-pr.sh <pr> [<pr> ...]
#
# Archives every QA review of each pull request that is not on qa-logs yet (archive-review.sh),
# so that no review depends on someone remembering to keep it. Run by the qa-log workflow on every
# merge to main, and by hand to backfill.
#
# A QA review is one posted by the account the agents use (QA_REVIEWER, by default the owner of
# the repository) whose text opens with "Independent QA review". On a public repository any account
# can post a review, and a stranger's must not be archived as QA.
#
# One bad item costs that item only, never the run: a review that save-log.sh refuses as content
# that may not be kept (exit 3: gitleaks flags it, its comments or its run logs) is recorded as
# withheld.txt in its folder, so it is not tried again; any other failure, an exit 0 without a
# `saved:` or `url:` line included, is reported as skipped and tried again on the next run. Exit 0
# unless the list of reviews itself cannot be read.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
owner="${QA_REVIEWER:-${repo%%/*}}"
[[ "$owner" =~ ^[A-Za-z0-9-]+$ ]] || { echo "archive-pr: '$owner' is not a GitHub login" >&2; exit 2; }
tree="$(gh api "repos/$repo/git/trees/qa-logs?recursive=1" --jq '.tree[].path' 2>/dev/null || true)"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
kept=0 saved=0 withheld=0 skipped=0
for pr in "$@"; do
  list="$(gh api --paginate "repos/$repo/pulls/$pr/reviews" \
    --jq ".[] | select(.user.login == \"$owner\" and (.body | startswith(\"Independent QA review\"))) | \"\(.id) \(.commit_id) \(.submitted_at)\"")"
  while read -r id sha at; do
    [ -n "$id" ] || continue
    stamp="$(date -u -d "$at" +%Y%m%dT%H%M%SZ)"
    dest="pr/$pr/${sha:0:7}/review-$stamp"
    if grep -qx "$dest" <<<"$tree"; then echo "kept already: $dest"; kept=$((kept + 1)); continue; fi
    code=0; "$here/archive-review.sh" "$pr" "$id" >"$log" 2>&1 || code=$?
    if [ "$code" -eq 0 ] && grep -E '^(saved|url):' "$log"; then saved=$((saved + 1)); continue; fi
    if [ "$code" -eq 3 ]; then
      note="$(mktemp -d)"
      {
        echo "Review $id on #$pr (reviewed commit $sha, submitted $at) was not kept here:"
        echo "save-log.sh refused its folder as content that may not be kept (a possible secret in the"
        echo "review, the comments before it, or its run logs). The review stays on GitHub:"
        echo "https://github.com/$repo/pull/$pr#pullrequestreview-$id"
        echo
        echo "What was refused (values redacted):"
        grep -E '^(RuleID|File|Line|Fingerprint):|^save-log:' "$log" || true
      } > "$note/withheld.txt"
      if "$here/save-log.sh" "$note" "$dest" "qa-logs: review $id on #$pr withheld" | grep -E '^(saved|url):'; then
        echo "::warning::archive-pr: review $id on #$pr withheld (see $dest/withheld.txt)"
        withheld=$((withheld + 1)); rm -rf "$note"; continue
      fi
      rm -rf "$note"
    fi
    echo "::warning::archive-pr: review $id on #$pr skipped (exit $code), tried again on the next run: $(tail -n 3 "$log" | tr '\n' ' ' | cut -c1-300)"
    skipped=$((skipped + 1))
  done <<<"$list"
done
echo "archive-pr: $saved saved, $kept kept already, $withheld withheld, $skipped skipped"
