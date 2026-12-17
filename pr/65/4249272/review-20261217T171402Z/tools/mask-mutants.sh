#!/usr/bin/env bash
# usage: mask-mutants.sh <clone with scripts/qa/mask-block.test.sh>
set -uo pipefail
C="$1"; F="$C/scripts/qa/archive-review.sh"
orig="$(cat "$F")"
mut() { # name, node replace from, to
  local name="$1" from="$2" to="$3"
  node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const s=fs.readFileSync(f,"utf8");if(!s.includes(a)){console.error("NOAPPLY");process.exit(3)}fs.writeFileSync(f,s.split(a).join(b));' "$F" "$from" "$to" || { echo "$name: DID NOT APPLY"; return; }
  local out code
  out="$(bash "$C/scripts/qa/mask-block.test.sh" 2>&1)"; code=$?
  printf '%s %s: exit %s, %s %s\n' "$([ $code = 0 ] && echo SURVIVED || echo 'KILLED  ')" "$name" "$code" "$(grep -E '^reduced mask block' <<<"$out")" "$(grep -E '^FAIL' <<<"$out" | head -2 | sed -E 's/ghh_[A-Za-z0-9]+/ghh_<fake>/g' | tr '\n' ' ')"
  printf '%s\n' "$orig" > "$F"
}
echo "unmutated: $(bash "$C/scripts/qa/mask-block.test.sh" 2>&1 | tail -1)"
mut "M1 the ; before scope= dropped ([?&])" '([?&;]scope=)' '([?&]scope=)'
mut "M2 value class narrowed to letters and digits" '[^&#[:space:]"<>()]+' '[A-Za-z0-9]+'
mut "M3 review.md not masked" '} | mask_scope > "$out/review.md"' '} > "$out/review.md"'
mut "M4 comments.md not masked" '| mask_scope > "$out/comments.md"' '> "$out/comments.md"'
mut "M5 ci-runs.txt not masked" "| mask_scope >> \"\$out/ci-runs.txt\"" ">> \"\$out/ci-runs.txt\""
mut "M6 run log not masked" '| mask_scope > "$out/run-$run.log"' '> "$out/run-$run.log"'
mut "M7 only the first scope= of a line masked (no g)" '\1masked/g' '\1masked/'
mut "M8 value deleted instead of replaced by masked" '\1masked/g' '\1/g'
mut "M9 only ?scope= masked" '([?&;]scope=)' '([?]scope=)'
mut "M10 mask stops at an underscore" '[^&#[:space:]"<>()]+' '[^_&#[:space:]"<>()]+'
[ "$(cat "$F")" = "$orig" ] && echo "archive-review.sh restored"
