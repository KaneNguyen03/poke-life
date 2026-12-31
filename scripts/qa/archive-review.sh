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
# A run's log is the text of each file of its log zip (gh api .../actions/runs/<id>/logs), in the
# zip's order, each under a "==> <name> <==" line. When the runs cannot be listed, when there are
# 1000 or more, or when a run's log zip cannot be read, it saves nothing and exits 1; a run whose
# zip GitHub no longer has (HTTP 410) is saved as "log expired". A log that would be saved as
# more than 100 MiB (104857600 bytes) is left out: its run-<id>.log holds one line instead, with the
# run, the size and the limit.
# The outcome is save-log.sh's own exit code. What it prints is held in memory and printed when it
# ends, all on stdout (a script killed before the save ends shows none of it); when that cannot be
# written, a line on stderr says so and the exit code stays.
# When save-log.sh ends with exit 1, or with exit 0 and no `saved:` line, it asks qa-logs again as
# above: a folder that now holds this review prints the `url:` line (exit 0); otherwise exit 1.
# Used to backfill #11-#14, and by the review-pr skill after posting a review.
set -euo pipefail
pr="${1:?pr number}"
id="${2:?review id}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
# GitHub blocks files larger than 100 MiB:
# https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github
limit=104857600
out="$(mktemp -d)"
scratch="$(mktemp -d)"
trap 'rm -rf "$out" "$scratch"' EXIT
. "$here/run-log.sh"
archived() {
  local tip kept
  tip="$(gh api "repos/$repo/commits/qa-logs" --jq .sha 2>/dev/null)" &&
    kept="$(gh api -H "Accept: application/vnd.github.raw" "repos/$repo/contents/$dest/review.md?ref=$tip" 2>/dev/null)" || return 2
  if [ "${kept%%$'\n'*}" != "# Review $id on #$pr" ]; then
    echo "archive-review: $dest in qa-logs holds another review, not review $id on #$pr; nothing was saved" >&2
    return 1
  fi
  echo "url: https://github.com/$repo/tree/$tip/$dest (review $id on #$pr is archived already)"
}

gh api "repos/$repo/pulls/$pr/reviews/$id" > "$out/review.json"
sha="$(jq -r .commit_id "$out/review.json")"
at="$(jq -r .submitted_at "$out/review.json")"
dest="pr/$pr/${sha:0:7}/review-$(date -u -d "$at" +%Y%m%dT%H%M%SZ)"
rc=0; archived || rc=$?
[ "$rc" = 2 ] || exit "$rc"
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
runs="$(gh run list --repo "$repo" --commit "$sha" --limit 1000 --json databaseId --jq '.[].databaseId')" ||
  { echo "archive-review: the runs on ${sha:0:7} could not be listed; nothing was saved" >&2; exit 1; }
[ "$(wc -w <<<"$runs")" -lt 1000 ] || { echo "archive-review: ${sha:0:7} has 1000 runs or more, more than one list holds; nothing was saved" >&2; exit 1; }
for run in $runs; do
  gh run view "$run" --repo "$repo" --json databaseId,name,conclusion,url,jobs \
    --jq '"\(.name) run \(.databaseId): \(.conclusion) \(.url)\n" + ([.jobs[] | "  \(.name): \(.conclusion)"] | join("\n"))' | mask_scope >> "$out/ci-runs.txt"
  rc=0; run_log "$repo" "$run" "$scratch" || rc=$?
  case "$rc" in
    0) ;;
    4) echo "log expired" > "$scratch/log" ;;
    5) echo "archive-review: the log zip of run $run could not be read; nothing was saved" >&2; exit 1 ;;
    *) echo "archive-review: the log of run $run could not be read ($(head -n 1 "$scratch/err")); nothing was saved" >&2; exit 1 ;;
  esac
  keep_log < "$scratch/log" > "$out/run-$run.log"
  size="$(stat -c %s "$out/run-$run.log")"
  [ "$size" -le "$limit" ] || echo "log left out: the log of run $run is $size bytes, over GitHub's limit of $limit bytes for one file" > "$out/run-$run.log"
done
code=0; said="$("$here/save-log.sh" "$out" "$dest" "qa-logs: review $id on #$pr at ${sha:0:7}" 2>&1)" || code=$?
trap '' PIPE XFSZ
[ -z "$said" ] || printf '%s\n' "$said" || echo "archive-review: what save-log.sh printed could not be written; it ended with exit $code" >&2 || true
if [ "$code" = 0 ] && [[ $'\n'$said == *$'\n'saved:* ]]; then exit 0; fi
if [ "$code" = 0 ] || [ "$code" = 1 ]; then
  rc=0; archived || rc=$?
  [ "$rc" != 0 ] || exit 0
  [ "$code" = 1 ] || echo "archive-review: save-log.sh ended without saving $dest, and qa-logs does not show it holding this review" >&2
  exit 1
fi
exit "$code"
