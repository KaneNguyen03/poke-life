#!/usr/bin/env bash
# archive-review.sh <pr> <review-id>
#
# Keeps a posted QA review for good, next to the evidence it rests on: the review text, the PR
# comments posted from the previous review up to this one (the author's verification logs and
# fix reports), and the full log of every workflow run on the reviewed commit. Saves them to
# qa-logs at pr/<n>/<sha7>/review-<UTC time of the review>/ with save-log.sh. A scope=
# value after ?, & or ; is masked in each of them. When qa-logs holds that folder already and its
# review.md is this review's, it saves nothing and prints one `url:` line saying so (exit 0); when
# the folder holds another review, exit 1.
# Used to backfill #11-#14, and by the review-pr skill after posting a review.
set -euo pipefail
pr="${1:?pr number}"
id="${2:?review id}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
mask_scope() { sed -E 's/([?&;]scope=)[^&#[:space:]"<>()]+/\1masked/g'; }

gh api "repos/$repo/pulls/$pr/reviews/$id" > "$out/review.json"
sha="$(jq -r .commit_id "$out/review.json")"
at="$(jq -r .submitted_at "$out/review.json")"
dest="pr/$pr/${sha:0:7}/review-$(date -u -d "$at" +%Y%m%dT%H%M%SZ)"
if tip="$(gh api "repos/$repo/commits/qa-logs" --jq .sha 2>/dev/null)" &&
  kept="$(gh api -H "Accept: application/vnd.github.raw" "repos/$repo/contents/$dest/review.md?ref=$tip" 2>/dev/null)"; then
  if [ "${kept%%$'\n'*}" != "# Review $id on #$pr" ]; then
    echo "archive-review: $dest in qa-logs holds another review, not review $id on #$pr; nothing was saved" >&2
    exit 1
  fi
  echo "url: https://github.com/$repo/tree/$tip/$dest (review $id on #$pr is archived already)"
  exit 0
fi
prev="$(gh api "repos/$repo/pulls/$pr/reviews" --jq "[.[] | select(.submitted_at < \"$at\") | .submitted_at] | max // \"1970-01-01T00:00:00Z\"")"
{
  echo "# Review $id on #$pr"
  echo
  echo "- Reviewed commit: \`$sha\`"
  echo "- Submitted: $at"
  echo "- URL: $(jq -r .html_url "$out/review.json")"
  echo
  jq -r .body "$out/review.json"
} | mask_scope > "$out/review.md"
rm "$out/review.json"
gh api --paginate "repos/$repo/issues/$pr/comments" \
  --jq ".[] | select(.created_at > \"$prev\" and .created_at <= \"$at\") | \"## Comment \(.id) at \(.created_at)\n\n\(.html_url)\n\n\(.body)\n\"" | mask_scope > "$out/comments.md"
[ -s "$out/comments.md" ] || rm "$out/comments.md"
for run in $(gh run list --repo "$repo" --commit "$sha" --json databaseId --jq '.[].databaseId'); do
  gh run view "$run" --repo "$repo" --json databaseId,name,conclusion,url,jobs \
    --jq '"\(.name) run \(.databaseId): \(.conclusion) \(.url)\n" + ([.jobs[] | "  \(.name): \(.conclusion)"] | join("\n"))' | mask_scope >> "$out/ci-runs.txt"
  { gh run view "$run" --repo "$repo" --log 2>/dev/null || echo "log expired"; } | tr -d '\000' | { iconv -c -f UTF-8 -t UTF-8 || true; } | mask_scope > "$out/run-$run.log"
done
"$here/save-log.sh" "$out" "$dest" "qa-logs: review $id on #$pr at ${sha:0:7}"
