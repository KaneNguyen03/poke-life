#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.RPyx7xiC7b/clone/scripts/qa/eval-results.mjs
C=/tmp/tmp.RPyx7xiC7b/craft
CI=ci/2026-12-03/planted-defects-502-1-68e68f1
meta='{"run":502,"attempt":1,"workflow":"planted-defects","event":"pull_request","conclusion":"success","branch":"b","sha":"68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c","created":"2026-12-03T10:15:00Z","url":"u","jobs":[],"pull_requests":[47]}'
n=0
case_() { # name, artifact, content (raw text)
  n=$((n+1)); local d="$C/c$n"; mkdir -p "$d/reports/$2"
  printf '%s' "$meta" > "$d/meta.json"
  printf '%s' "$3" > "$d/reports/$2/results.json"
  local out err rc
  out="$(node "$S" "$d" "$CI" "$d/evals" 2>"$d/err")"; rc=$?
  printf '%-60s exit=%s stdout=[%s] files=[%s] stderr=%s\n' "$1" "$rc" "$(echo $out)" "$( [ -d "$d/evals" ] && (cd "$d/evals" && find . -type f | sort | tr '\n' ' '))" "$(head -c 200 "$d/err" | tr '\n' ' ')"
}
case_ "id with ../ traversal" planted-defects '{"tier":"pr","results":[{"id":"../../x","result":"CAUGHT"}]}'
case_ "id with newline" planted-defects '{"tier":"pr","results":[{"id":"a\nb","result":"CAUGHT"}]}'
case_ "id number" planted-defects '{"tier":"pr","results":[{"id":5,"result":"CAUGHT"}]}'
case_ "id empty" planted-defects '{"tier":"pr","results":[{"id":"","result":"CAUGHT"}]}'
case_ "id constructor (prototype name)" planted-defects '{"tier":"pr","results":[{"id":"constructor","result":"CAUGHT"},{"id":"__proto__","result":"CAUGHT"}]}'
case_ "id with trailing newline" planted-defects '{"tier":"pr","results":[{"id":"a\n","result":"CAUGHT"}]}'
case_ "tier ../x" planted-defects '{"tier":"../x","results":[]}'
case_ "tier array [pr]" planted-defects '{"tier":["pr"],"results":[]}'
case_ "tier missing" planted-defects '{"results":[]}'
case_ "results is an object" planted-defects '{"tier":"pr","results":{"0":{"id":"a","result":"CAUGHT"}}}'
case_ "results is a string" planted-defects '{"tier":"pr","results":"CAUGHT"}'
case_ "results missing" planted-defects '{"tier":"pr"}'
case_ "row is null" planted-defects '{"tier":"pr","results":[null]}'
case_ "row is an array" planted-defects '{"tier":"pr","results":[["a","CAUGHT"]]}'
case_ "row is a string" planted-defects '{"tier":"pr","results":["a"]}'
case_ "result lower-case caught" planted-defects '{"tier":"pr","results":[{"id":"a","result":"caught"}]}'
case_ "result missing" planted-defects '{"tier":"pr","results":[{"id":"a"}]}'
case_ "result __proto__" planted-defects '{"tier":"pr","results":[{"id":"a","result":"__proto__"}]}'
case_ "top-level is an array" planted-defects '[{"tier":"pr"}]'
case_ "top-level null" planted-defects 'null'
case_ "empty file" planted-defects ''
case_ "not JSON" planted-defects '{"tier":'
case_ "BOM + JSON" planted-defects $'\xef\xbb\xbf{"tier":"pr","results":[]}'
case_ "evidence newline, backtick, pipe, quote, NUL" planted-defects '{"tier":"pr","results":[{"id":"a","result":"CAUGHT","evidence":"x|y`z`\n\"q\"\u0000$(id)"}]}'
case_ "evidence secret-looking (fake AWS key)" planted-defects '{"tier":"pr","results":[{"id":"a","result":"CAUGHT","evidence":"AKIA'"IOSFODNN7EXAMPLE"'"}]}'
case_ "evidence number, detail string" planted-defects '{"tier":"pr","results":[{"id":"a","result":"FAILED_OTHERWISE","evidence":42,"detail":"d"}]}'
case_ "evidence lone surrogate" planted-defects '{"tier":"pr","results":[{"id":"a","result":"CAUGHT","evidence":"\ud800x"}]}'
case_ "duplicate keys: tier pr then v1" planted-defects '{"tier":"pr","tier":"v1","results":[]}'
case_ "tier v1 in planted-defects-v1 (valid)" planted-defects-v1 '{"tier":"v1","results":[]}'
case_ "deep nesting 200k" planted-defects "{\"tier\":\"pr\",\"results\":[],\"x\":$(printf '[%.0s' $(seq 1 200000))$(printf ']%.0s' $(seq 1 200000))}"
