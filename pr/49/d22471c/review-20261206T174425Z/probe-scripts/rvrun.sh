P=/tmp/tmp.nerPtrw654/probe
scenario="$1"; base="$2"; review="$3"; checkout="${4:-}"; shell="${5:-bash -e}"
node "$P/make.mjs" "$P/reviews.jsonl" "$scenario"
: > "$P/calls"
rt="$(mktemp -d)"
if [ -n "$checkout" ]; then git -C "$P/repo" checkout -q "$checkout"; fi
(cd "$P/repo" && PATH="$P/bin:$PATH" STUB_REVIEWS="$P/reviews.jsonl" STUB_CALLS="$P/calls" GITHUB_REPOSITORY=o/r RUNNER_TEMP="$rt" PR=9 HEAD_SHA=2fa81ea8779fc03f4fcf0c2308631d7063dddacb BASE_SHA="$base" REVIEW_ID="$review" $shell "$P/run.sh" > "$P/out" 2>&1)
e=$?
echo "== scenario=$scenario base=${base:0:7} review=$review checkout=${checkout:0:7} shell='$shell' exit=$e"
cut -c1-300 "$P/out"
rm -rf -- "$rt"
