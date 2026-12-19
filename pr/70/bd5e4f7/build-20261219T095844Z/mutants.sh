#!/usr/bin/env bash
set -uo pipefail
S="$1"
C="$S/clone"
cd "$C"
f=evals/review/score.mjs
mutate() {
  local name="$1" from="$2" to="$3"
  node -e '
const fs = require("fs");
const [file, from, to] = process.argv.slice(1);
const t = fs.readFileSync(file, "utf8");
if (!t.includes(from)) { console.error("NOT FOUND"); process.exit(9); }
fs.writeFileSync(file, t.replace(from, to));' "$f" "$from" "$to" || { echo "$name: mutation text not found"; return; }
  node evals/review/score.test.mjs > "$S/out/mut.txt" 2>&1
  local code=$?
  if [ $code -ne 0 ]; then echo "killed   $name ($(grep -c '^FAIL' "$S/out/mut.txt") failing)"; else echo "SURVIVED $name"; fi
  git checkout -q -- "$f"
}
mutate 'verdict ignored' '!unmatched.length && verdictOk' '!unmatched.length'
mutate 'one word group is enough' 'spec.words.every((group)' 'spec.words.some((group)'
mutate 'words read from the title only' '[finding.title, ...finding.evidence.map((e) => e.command)]' '[finding.title]'
mutate 'no results check before writing' 'if (!isValidResults(file)) {' 'if (false) {'
mutate 'no lower line bound' 'e.line >= w.lines[0] && ' ''
mutate 'path suffix without a slash' 'path.endsWith(`/${expected}`)' 'path.endsWith(expected)'
mutate '--ref without --store' "if (!storing && (values.ref !== undefined || values['allure-report'] !== undefined)) return null;" "if (!storing && values['allure-report'] !== undefined) return null;"
mutate 'from > to accepted' 'from > to ||' ''
mutate 'neither where nor words accepted' 'if (!where.length && !words.length) out.push' 'if (false) out.push'
mutate 'empty dataset accepted' 'if (!cases.length) problems.push' 'if (false) problems.push'
mutate 'a reported Blocker counts for every match' 'const found = distinctMatches(wanted, reported);' 'const found = wanted.filter((s) => reported.some((f) => matches(f, s))).length;'
mutate 'a stray file in cases/ accepted' 'if (!e.isDirectory()) problems.push' 'if (false) problems.push'
mutate 'non-string planted accepted' "if (c.planted !== undefined && !fits(ID, c.planted))" "if (typeof c.planted === 'string' && !fits(ID, c.planted))"
mutate 'a clean case may expect a blocker' "if (c.clean && blockers) out.push" "if (false) out.push"
mutate 'an invalid record still scored' 'if (problems.length)
    return missed(' 'if (false)
    return missed('
mutate 'a missing --prompt accepted' "!statSync(opts.prompt, { throwIfNoEntry: false })?.isFile()" "false"
mutate 'should-fix counted as a reported Blocker' "const reported = record.findings.filter((f) => f.severity === 'blocker');" "const reported = record.findings.filter((f) => f.severity !== 'note');"
mutate 'extras ignored' 'const allowed = [...c.expected, ...(c.extras ?? [])];' 'const allowed = [...c.expected];'
