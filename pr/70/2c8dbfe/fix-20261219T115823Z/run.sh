#!/usr/bin/env bash
set -uo pipefail
S="$1"
C="$S/clone"
cd "$C"
echo "head $(git rev-parse HEAD)"
swap() {
  node -e '
const fs = require("fs");
const [file, from, to] = process.argv.slice(1);
const t = fs.readFileSync(file, "utf8");
if (!t.includes(from)) { console.error("weakening text not found in " + file); process.exit(9); }
fs.writeFileSync(file, t.replace(from, to));' "$@"
}
selftest() { node evals/review/score.test.mjs > "$S/out/t.txt" 2>&1; local x=$?; grep -E "^FAIL" "$S/out/t.txt" | head -6; tail -1 "$S/out/t.txt"; echo "exit $x"; }
F="$S/out/fx"; rm -rf "$F" "$S/out/sets"; node evals/review/score.test.mjs --fixtures "$F" > /dev/null
node "$S/mk.mjs" "$C" "$S/out/sets"
printf 'prompt\n' > "$S/out/prompt.txt"
store() { local dir="$S/out/store-$1"; shift; rm -rf "$dir"; node evals/review/score.mjs "$@" --store "$dir" --model m --prompt "$S/out/prompt.txt" --ref fixture-branch > "$S/out/s.txt" 2>&1; local x=$?; grep -E "^review:|refused|cannot score|Error|EISDIR|stored" "$S/out/s.txt" | head -4; echo "exit $x; results.json $( [ -f "$dir/results.json" ] && echo WRITTEN || echo absent)"; }

echo "=== B1: #13's real review at 980b31c, restated as a record (S1 and S2 as should-fix, pass with conditions)"
node evals/review/score.mjs "$S/out/sets/real13" | grep -E "rv-circular-limits"
echo "--- a review that omits S1 (only S2 and the notes, pass with conditions)"
node evals/review/score.mjs "$S/out/sets/omitS1" | grep -E "rv-circular-limits"

echo "=== S1: --store on a partial or odd folder"
mkdir -p "$S/out/empty"
echo "--- an empty folder"; store empty "$S/out/empty"
rm -rf "$S/out/two"; cp -r "$F" "$S/out/two"; rm "$S/out/two/rv-scope-main-ts.md" "$S/out/two/rv-refresh-revoke-race.md"
echo "--- two reviews missing"; store two "$S/out/two"
rm -rf "$S/out/stray"; cp -r "$F" "$S/out/stray"; echo 1 > "$S/out/stray/exit.txt"; cp "$F/rv-scope-main-ts.md" "$S/out/stray/rv-scope-main-tss.md"
echo "--- an exit.txt and a review named for no case"; store stray "$S/out/stray"
rm -rf "$S/out/dir"; cp -r "$F" "$S/out/dir"; rm "$S/out/dir/rv-scope-main-ts.md"; mkdir "$S/out/dir/rv-scope-main-ts.md"
echo "--- a folder named rv-scope-main-ts.md, with --store"; store dir "$S/out/dir"
echo "--- the same, without --store"; node evals/review/score.mjs "$S/out/dir" > "$S/out/s.txt" 2>&1; echo "exit $?"; grep -E "rv-scope-main-ts|EISDIR|^review:" "$S/out/s.txt" | head -3

echo "=== S2 and S3: the reviewer's weakenings"
echo "--- baseline"; selftest
echo "--- W13 suite false_blockers counts cases"
swap evals/review/score.mjs "false_blockers: sum('falseBlockers')," "false_blockers: scored.filter((s) => s.falseBlockers).length,"
selftest; git checkout -q -- evals/review
echo "--- W16 subject.cases without the defect.patch blobs"
swap evals/review/score.mjs "filesUnder(CASES).map(" "filesUnder(CASES).filter((f) => f.endsWith('.json')).map("
selftest; git checkout -q -- evals/review
echo "--- W17 subject.skill holds the prompt's blob"
swap evals/review/score.mjs "skill: blobOf(join(ROOT, SKILL))," "skill: blobOf(resolve(opts.prompt)),"
selftest; git checkout -q -- evals/review
echo "--- W25 rv-owner-cancels-preparing's range moved to [1, 5]"
swap evals/review/cases/rv-owner-cancels-preparing/case.json '"lines": [26, 36]' '"lines": [1, 5]'
selftest; git checkout -q -- evals/review
