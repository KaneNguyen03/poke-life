#!/usr/bin/env bash
# usage: mutate.sh <id> <file> <perl substitution> <check: infra|unit-ops|int:<file>|none> <description>
set -u
S=<scratch>
cd $S/clone || exit 2
id=$1 file=$2 subst=$3 check=$4 desc=$5
before=$(git hash-object "$file")
perl -0pi -e "$subst" "$file"
if [[ $(git hash-object "$file") == "$before" ]]; then
  echo "$id | $desc | NOT APPLIED"
  exit 0
fi
case $check in
  infra) out=$($S/bin/clean node --test infra/test/ 2>&1); rc=$?; line=$(grep -E '^not ok|^# fail|ℹ fail' <<<"$out" | head -2 | tr '\n' ' ');
    failing=$(grep -E '^ *✖ ' <<<"$out" | grep -v 'infra\/' | sed 's/^ *✖ //; s/ ([0-9.]*ms)//' | sort -u | head -4 | tr '\n' ';') ;;
  unit-ops) out=$(cd apps/api && $S/bin/clean npx --no-install vitest run --project unit src/modules/ops 2>&1); rc=$?;
    failing=$(grep -E '^\s+(×|✗|FAIL)' <<<"$out" | head -3 | sed 's/^ *//' | tr '\n' ';'); line=$(grep -E 'Tests ' <<<"$out" | head -1) ;;
  int:*) f=${check#int:}; out=$(cd apps/api && $S/bin/clean npx --no-install vitest run --project int "$f" 2>&1); rc=$?;
    failing=$(grep -E '^\s+(×|✗|FAIL)' <<<"$out" | head -3 | sed 's/^ *//' | tr '\n' ';'); line=$(grep -E 'Tests ' <<<"$out" | head -1) ;;
  none) rc=n/a; failing='no test runs this file'; line='' ;;
esac
git checkout -q -- "$file"
verdict=$([[ $rc == 0 || $rc == n/a ]] && echo SURVIVED || echo KILLED)
echo "$id | $desc | $file | check=$check | exit=$rc | $verdict | ${failing:-} ${line:-}"
