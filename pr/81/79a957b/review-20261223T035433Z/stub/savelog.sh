#!/usr/bin/env bash
set -u
S=<scratch>
C=$S/clone
M=$S/savelog
rm -rf -- "$M"; mkdir -p "$M/dir"
git -C "$C" show origin/main:scripts/qa/save-log.sh > "$C/scripts/qa/save-log.main.sh"; chmod +x "$C/scripts/qa/save-log.main.sh"
echo "page" > "$M/trend.md"; echo "log" > "$M/dir/a.txt"; echo "ql" > "$M/qa-log.md"
G=$(dirname "$(command -v gitleaks)")
run() {
  local ver="$1" remote="$2" repl="$3" src="$4" dest="$5" script=save-log.sh
  [ "$ver" = main ] && script=save-log.main.sh
  (cd "$C" && env -i "HOME=$HOME" "PATH=$G:/usr/local/bin:/usr/bin:/bin" QA_LOGS_REMOTE="$remote" \
    GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid ${repl:+QA_LOGS_REPLACE="$repl"} \
    bash "scripts/qa/$script" "$src" "$dest" > "$M/last.log" 2>&1)
  echo $?
}
fresh() { local r="$M/$1.git"; rm -rf -- "$r"; git init -q --bare "$r"; echo "$r"; }
row() {
  local label="$1" repl="$2" src="$3" dest="$4" pre="${5:-}"
  local rm rh
  rm=$(fresh m); rh=$(fresh h)
  if [ -n "$pre" ]; then run head "$rm" "" "$M/trend.md" evals/review/trend.md >/dev/null; run head "$rh" "" "$M/trend.md" evals/review/trend.md >/dev/null; echo "page 2" > "$M/trend2.md"; fi
  local s="$src"; [ -n "$pre" ] && [ "$src" = "$M/trend.md" ] && s="$M/trend2.md"
  rm=$(run main "$rm" "$repl" "$s" "$dest"); local lm; lm=$(tail -1 "$M/last.log" | cut -c1-90)
  rh=$(run head "$rh" "$repl" "$s" "$dest"); local lh; lh=$(tail -1 "$M/last.log" | cut -c1-90)
  printf '%s\t%s\t%s\t%s\n' "$label" "$rm" "$rh" "$lh"
}
printf 'case\tmain\thead\thead last line\n'
row "evals/review/trend.md, new" "" "$M/trend.md" evals/review/trend.md
row "evals/review/trend.md, exists, no QA_LOGS_REPLACE" "" "$M/trend.md" evals/review/trend.md pre
row "evals/review/trend.md, exists, QA_LOGS_REPLACE=evals/review/trend.md" evals/review/trend.md "$M/trend.md" evals/review/trend.md pre
row "evals/review/trend.md, new, QA_LOGS_REPLACE=evals/review/trend.md" evals/review/trend.md "$M/trend.md" evals/review/trend.md
row "QA_LOGS_REPLACE=evals/review/trend.md on qa-log.md" evals/review/trend.md "$M/qa-log.md" qa-log.md
row "QA_LOGS_REPLACE=qa-log.md on evals/review/trend.md" qa-log.md "$M/trend.md" evals/review/trend.md
row "QA_LOGS_REPLACE=evals/review/trend.md on a run folder" evals/review/trend.md "$M/dir" evals/review/20261223T000000Z
row "QA_LOGS_REPLACE=<run folder> on that run folder" evals/review/20261223T000000Z "$M/dir" evals/review/20261223T000000Z
row "evals/review/other.md" "" "$M/trend.md" evals/review/other.md
row "evals/review/trend.json" "" "$M/trend.md" evals/review/trend.json
row "evals/review/Trend.md" "" "$M/trend.md" evals/review/Trend.md
row "evals/review/trend.md.bak" "" "$M/trend.md" evals/review/trend.md.bak
row "evals/review/x/trend.md" "" "$M/trend.md" evals/review/x/trend.md
row "evals/trend.md" "" "$M/trend.md" evals/trend.md
row "evals/other/trend.md" "" "$M/trend.md" evals/other/trend.md
row "a folder to evals/review/trend.md, new" "" "$M/dir" evals/review/trend.md
row "a folder to evals/review/trend.md, page exists, QA_LOGS_REPLACE" evals/review/trend.md "$M/dir" evals/review/trend.md pre
row "a folder to qa-log.md, new (control)" "" "$M/dir" qa-log.md
row "evals/review/../review/trend.md" "" "$M/trend.md" evals/review/../review/trend.md
row "evals/review/trend.md/.." "" "$M/trend.md" evals/review/trend.md/..
row "evals/review/trend.md with a trailing newline" "" "$M/trend.md" $'evals/review/trend.md\n'
row "QA_LOGS_REPLACE='qa-log.md evals/review/trend.md'" "qa-log.md evals/review/trend.md" "$M/trend.md" evals/review/trend.md pre
row "QA_LOGS_REPLACE=qa-log.md,evals/review/trend.md" "qa-log.md,evals/review/trend.md" "$M/trend.md" evals/review/trend.md pre
row "QA_LOGS_REPLACE=<trend.md, newline, qa-log.md>" $'evals/review/trend.md\nqa-log.md' "$M/trend.md" evals/review/trend.md pre
row "qa-log.md, new (control)" "" "$M/qa-log.md" qa-log.md
row "evals/review/<UTC> run folder (control)" "" "$M/dir" evals/review/20261223T000000Z
rm -f -- "$C/scripts/qa/save-log.main.sh"
