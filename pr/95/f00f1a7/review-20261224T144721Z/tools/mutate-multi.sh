#!/usr/bin/env bash
# usage: mutate-multi.sh <id> <spec.json: [[file, from, to], ...]> <command...>
set -u
S=<scratch>
C=$S/clone
id=$1 spec=$2; shift 2
cd "$C" || exit 9
[ -z "$(git status --porcelain)" ] || { echo "$id: tree not clean, stop"; exit 9; }
node -e '
const fs=require("fs"); const spec=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
for (const [f,a,b] of spec) { const s=fs.readFileSync(f,"utf8"); const n=s.split(a).length-1;
  if(n!==1){console.error(f+": occurrences of from: "+n); process.exit(3);} fs.writeFileSync(f,s.replace(a,b)); }' "$spec" || { echo "$id: could not apply"; git checkout -q -- .; exit 9; }
mkdir -p "$S/out/06-mutants"
log=$S/out/06-mutants/$id.log
{ echo "## $id"; echo "change:"; git diff -U0 | grep -E '^[-+][^-+]|^\+\+\+'; echo "command: $*"; } > "$log"
env -u ANTHROPIC_DEFAULT_FABLE_MODEL -u ANTHROPIC_BASE_URL -u ANTHROPIC_DEFAULT_OPUS_MODEL -u ANTHROPIC_AUTH_TOKEN bash -c "$*" >> "$log" 2>&1
code=$?
echo "exit: $code" >> "$log"
git checkout -q -- .
[ -z "$(git status --porcelain)" ] || echo "$id: WARNING tree not clean after revert: $(git status --porcelain | head -3)"
echo "$id exit=$code"
grep -E '^\s*(×|✘)|passed|failed|Error:|^\s+[-+] ' "$log" | head -14
