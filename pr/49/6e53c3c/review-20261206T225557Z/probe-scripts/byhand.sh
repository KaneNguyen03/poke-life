P=/tmp/tmp.pMYfgzwGIM/probe
C=/tmp/tmp.pMYfgzwGIM/clone
HEAD=2fa81ea8779fc03f4fcf0c2308631d7063dddacb
OLD=affdb6026b02ab3de3f5099d3f7960daacf983f3
pr() {
  label="$1"; head="$2"; shift 2
  node "$P/make.mjs" "$P/reviews.jsonl" "$@"
  out="$(cd "$C" && PATH="$P/bin:$PATH" STUB_REVIEWS="$P/reviews.jsonl" STUB_CALLS=/dev/null GITHUB_REPOSITORY=o/r node scripts/qa/review-verdict.mjs --pr 9 --head "$head" 2>&1)"
  printf '%-70s exit %s | %s\n' "$label" "$?" "$(echo "$out" | tr '\n' '~' | cut -c1-200)"
}
echo "## the coordinator's by-hand path (docs/quality/README.md:226-229): --pr 9 --head <sha>, this PR's copy"
pr "record and first line name OLD, posted on HEAD; --head HEAD" "$HEAD" "50|mismatch"
pr "valid review posted on OLD only; --head HEAD" "$HEAD" "50|good|old"
pr "valid review posted on OLD only; --head OLD (the reviewed sha, not the PR head)" "$OLD" "50|good|old"
pr "valid review on HEAD; --head HEAD" "$HEAD" "50|good"
pr "valid review on HEAD then an owner reply; --head HEAD" "$HEAD" "50|good" "51|reply"
pr "only an owner reply on HEAD; --head HEAD" "$HEAD" "51|reply"
pr "valid review on HEAD, newer invalid on HEAD; --head HEAD" "$HEAD" "50|good" "51|bad"
pr "older valid QA review A, newer valid QA review B, both on HEAD; --head HEAD" "$HEAD" "50|good" "51|good"
pr "older valid QA review on HEAD, newer claimed re-review on HEAD; --head HEAD" "$HEAD" "50|good" "51|rereview"
pr "a claimed review with a BOM on HEAD only; --head HEAD" "$HEAD" "50|bom"
