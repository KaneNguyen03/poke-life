P=/tmp/tmp.ClQM6EA6fO/probe
C=/tmp/tmp.ClQM6EA6fO/clone
HEAD=2fa81ea8779fc03f4fcf0c2308631d7063dddacb
OLD=affdb6026b02ab3de3f5099d3f7960daacf983f3
pr() {
  label="$1"; head="$2"; shift 2
  node "$P/make.mjs" "$P/reviews.jsonl" "$@"
  out="$(cd "$C" && PATH="$P/bin:$PATH" STUB_REVIEWS="$P/reviews.jsonl" STUB_CALLS=/dev/null GITHUB_REPOSITORY=o/r node scripts/qa/review-verdict.mjs --pr 9 --head "$head" 2>&1)"
  printf '%-70s exit %s | %s\n' "$label" "$?" "$(echo "$out" | tr '\n' '~' | cut -c1-200)"
}
echo "## by hand, --pr 9 --head <sha>, with the pull request's own copy (the copy main will hold after the merge)"
pr "record and first line name OLD, posted on HEAD; --head HEAD" "$HEAD" "50|mismatch"
pr "valid review posted on OLD only; --head HEAD" "$HEAD" "50|good|old"
pr "valid review posted on OLD only; --head OLD (the reviewed sha, not the PR head)" "$OLD" "50|good|old"
pr "valid review on HEAD; --head HEAD" "$HEAD" "50|good"
pr "valid review on HEAD then an owner reply; --head HEAD" "$HEAD" "50|good" "51|reply"
pr "only an owner reply on HEAD; --head HEAD" "$HEAD" "51|reply"
pr "valid review on HEAD, newer invalid on HEAD; --head HEAD" "$HEAD" "50|good" "51|bad"
echo "## by hand, file mode on the posted body, then 'compare the review's commit_id with the head' (docs/quality/README.md)"
node "$P/make.mjs" "$P/reviews.jsonl" "50|mismatch"
node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8").trim()); require("fs").writeFileSync(process.argv[2], r.body); console.log("commit_id " + r.commit_id)' "$P/reviews.jsonl" "$P/posted.md"
(cd "$C" && node scripts/qa/review-verdict.mjs "$P/posted.md"); echo "file mode exit $?"
cid=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8").trim()).commit_id)' "$P/reviews.jsonl")
[ "$cid" = "$HEAD" ] && echo "commit_id == head: yes -> the docs' two checks both pass for a review whose record names $OLD" || echo "commit_id != head"
