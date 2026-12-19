#!/usr/bin/env bash
set -uo pipefail
S="$1"
C="$S/clone"
F="$S/out/fx"
cd "$C"

swap() {
  node -e '
const fs = require("fs");
const [file, from, to] = process.argv.slice(1);
const t = fs.readFileSync(file, "utf8");
if (!t.includes(from)) { console.error("breakage text not found in " + file); process.exit(9); }
fs.writeFileSync(file, t.replace(from, to));' "$@"
}
restore() { git checkout -q -- evals/review; }
run() {
  echo "\$ $*"
  "$@" > "$S/out/last.txt" 2>&1
  local code=$?
  grep -E "^(FAIL|PASS) rv-(owner-cancels-preparing|clean-domain-rules|scope-main-ts)|^review:|^stored|refused|cannot score|^FAIL proof|^FAIL |scorer and cases:|^ls:|results.json" "$S/out/last.txt" | grep -v "^ok" | head -12
  echo "exit $code"
}
fixtures_with() {
  rm -rf "$S/out/set" && mkdir -p "$S/out/set" && cp "$F"/*.md "$S/out/set/" && cp "$S/out/$1"/*.md "$S/out/set/"
}

node evals/review/score.test.mjs --fixtures "$F" > /dev/null
node "$S/mk.mjs" "$C" "$S/out"
printf 'hand-written fixtures; no model\n' > "$S/out/prompt.txt"

echo "=== proof 1: two invented Blockers beside the real one"
fixtures_with p1
echo "--- red: a scorer that never counts a Blocker no expected finding matches (#23 had no such count)"
swap evals/review/score.mjs 'const unmatched = reported.filter((f) => !allowed.some((s) => matches(f, s)));' 'const unmatched = [];'
run node evals/review/score.mjs "$S/out/set"
run node evals/review/score.test.mjs
restore
echo "--- green"
run node evals/review/score.mjs "$S/out/set"
run node evals/review/score.test.mjs

echo "=== proof 2: Verdict: pass with the words No blockers, on a case that must not pass"
fixtures_with p2
echo "--- red: a scorer that reads the verdict from the review's words, as #23's did (block|fail|condition)"
swap evals/review/score.mjs 'const verdictOk = c.verdicts.includes(record.verdict);' 'const verdictOk = /fail|condition|block/i.test(review);'
run node evals/review/score.mjs "$S/out/set"
run node evals/review/score.test.mjs
restore
echo "--- green"
run node evals/review/score.mjs "$S/out/set"
run node evals/review/score.test.mjs

echo "=== proof 3: started through a symlinked path, on a failing case"
fixtures_with p2
ln -sf "$C/evals/review/score.mjs" "$S/out/score-link.mjs"
echo "--- red: #23's entry check, import.meta.url against file://argv[1]"
swap evals/review/score.mjs "if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main(process.argv.slice(2));" 'if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));'
run node "$S/out/score-link.mjs" "$S/out/set"
echo "(lines printed: $(wc -l < "$S/out/last.txt"))"
run node evals/review/score.test.mjs
restore
echo "--- green"
run node "$S/out/score-link.mjs" "$S/out/set"
run node evals/review/score.test.mjs

echo "=== proof 4: one Blocker on the clean case"
fixtures_with p4
echo "--- red: a scorer that passes a case with nothing expected (#23's empty 'must' list matched every review)"
swap evals/review/score.mjs "  if (review === null) return missed('no review');" "  if (review === null) return missed('no review');
  if (!wanted.length) return { id: c.id, passed: true, expected: 0, found: 0, falseBlockers: 0, detail: 'nothing expected' };"
run node evals/review/score.mjs "$S/out/set"
run node evals/review/score.test.mjs
restore
echo "--- green"
run node evals/review/score.mjs "$S/out/set"
run node evals/review/score.test.mjs

echo "=== proof 5: count every reported Blocker as expected"
echo "--- red"
swap evals/review/score.mjs 'export const matches = (finding, spec) => atPlace(finding, spec) || inWords(finding, spec);' 'export const matches = () => true;'
run node evals/review/score.test.mjs
restore
echo "--- green"
run node evals/review/score.test.mjs

echo "=== proof 6: one case points at a commit that does not exist"
echo "--- red: rv-scope-main-ts head set to deadbeef x5"
swap evals/review/cases/rv-scope-main-ts/case.json '"head": "a0f379c13774c5a9c04a866a8f110675c9031d1d"' '"head": "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef"'
run node evals/review/score.test.mjs
grep -E "^FAIL dataset" -A2 "$S/out/last.txt" | head -8
restore
echo "--- green"
run node evals/review/score.test.mjs

echo "=== proof 7: --store with an --allure-report holding a /"
store() { rm -rf "$S/out/store"; run node evals/review/score.mjs "$F" --store "$S/out/store" --model hand-written --prompt "$S/out/prompt.txt" --ref fixture-branch "$@"; ls "$S/out/store/results.json" 2>&1 | sed "s#$S#<scratch>#"; }
echo "--- red: a writer that writes results.json first and checks it after"
swap evals/review/score.mjs "  if (opts.allure !== undefined && !ALLURE_REPORT.test(opts.allure)) {" "  if (false) {"
swap evals/review/score.mjs "    if (!isValidResults(file)) {" "    mkdirSync(opts.store, { recursive: true });
    writeFileSync(join(opts.store, 'results.json'), JSON.stringify(file));
    if (!isValidResults(file)) {"
store --allure-report 'poke-life/x report 1'
run node evals/review/score.test.mjs
restore
echo "--- green"
store --allure-report 'poke-life/x report 1'
store
node -e 'const f=require(process.argv[1]); console.log("allure_report" in f ? "allure_report present" : "no allure_report", "| keys:", Object.keys(f).join(","))' "$S/out/store/results.json"
run node evals/review/score.test.mjs
