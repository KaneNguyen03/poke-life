#!/usr/bin/env bash
# usage: mutate.sh <id> <file> <from> <to> <command...>
set -u
S=<scratch>
C=$S/clone
id=$1 file=$2 from=$3 to=$4; shift 4
cd "$C" || exit 9
[ -z "$(git status --porcelain)" ] || { echo "$id: tree not clean, stop"; exit 9; }
node -e '
const fs=require("fs"); const [f,a,b]=process.argv.slice(1);
const s=fs.readFileSync(f,"utf8"); const n=s.split(a).length-1;
if(n!==1){console.error("occurrences of from: "+n); process.exit(3);} fs.writeFileSync(f,s.replace(a,b));' "$file" "$from" "$to" || { echo "$id: could not apply"; exit 9; }
log=$S/out/06-mutants/$id.log
mkdir -p "$S/out/06-mutants"
{ echo "## $id"; echo "file: $file"; echo "change:"; git diff -U0 -- "$file" | grep -E '^[-+][^-+]'; echo "command: $*"; } > "$log"
env -u ANTHROPIC_DEFAULT_FABLE_MODEL -u ANTHROPIC_BASE_URL -u ANTHROPIC_DEFAULT_OPUS_MODEL -u ANTHROPIC_AUTH_TOKEN "$@" >> "$log" 2>&1
code=$?
echo "exit: $code" >> "$log"
git checkout -q -- "$file"
[ -z "$(git status --porcelain)" ] || echo "$id: WARNING tree not clean after revert"
echo "$id exit=$code"
grep -E '^\s*(×|✗|FAIL|✘)|AssertionError|Expected|Received|^\s+[-+] ' "$log" | grep -v '^\s*$' | head -8
