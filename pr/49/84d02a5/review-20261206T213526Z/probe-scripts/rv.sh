P=/tmp/tmp.ClQM6EA6fO/probe
label="$1"; review="$2"; shift 2
base="${BASE-$(cat $P/base.sha)}"
node "$P/make.mjs" "$P/reviews.jsonl" "$@"
: > "$P/calls"
rt="$(mktemp -d)"
(cd "$P/repo" && PATH="$P/bin:$PATH" STUB_REVIEWS="$P/reviews.jsonl" STUB_CALLS="$P/calls" GITHUB_REPOSITORY=o/r RUNNER_TEMP="$rt" PR=9 HEAD_SHA=2fa81ea8779fc03f4fcf0c2308631d7063dddacb BASE_SHA="$base" REVIEW_ID="$review" bash -e "$P/run.sh" > "$P/out" 2>&1)
e=$?
printf '%-58s exit %s | %s\n' "$label" "$e" "$(head -c 400 "$P/out" | tr '\n' '~' | cut -c1-230)"
rm -rf -- "$rt"
