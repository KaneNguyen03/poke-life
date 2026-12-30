#!/usr/bin/env bash
# var.sh: malformed and well-formed QA_LOGS_RACE_MS x path x mode, main beside head
S=<scratch>; w="$(mktemp -d "$S/vr.XXXXXX")"; unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
git init -q --bare "$w/r.git"; mkdir -p "$w/src" "$w/fill/review-20261201T000000Z"; echo x > "$w/src/a.txt"; echo x > "$w/page"; echo x > "$w/fill/review-20261201T000000Z/run-1.log"
nl=$'1 2 3\n4 5 6'; tab=$'1\t2\t3'
vals=("1 2" "1 2 3 4" "abc" " 1 2 3" "1 2 3 " "1  2 3" "$tab" "$nl" "01 2 3" "-1 2 3" "+1 2 3" "1.5 2 3" "1e3 2 3" "0x10 2 3" "1000000000 1 1" "1 1000000000 1" "1 1 1000000000" "١ ٢ ٣" "1,2,3" " " "x[\$(touch $w/ran)] 1 1" "\$(touch $w/ran) 1 1")
for v in "${vals[@]}"; do for mode in plain replace fill; do for p in good bad; do
  case $mode in plain) src="$w/src" d=evals/v/20261229T000000Z e=() ;; replace) src="$w/page" d=qa-log.md e=(QA_LOGS_REPLACE=qa-log.md) ;; fill) src="$w/fill" d=pr/1/aaaaaaa e=(QA_LOGS_FILL=pr/1/aaaaaaa) ;; esac
  if [ $p = bad ]; then d=random/place; [ $mode = plain ] || e=("${e[0]%%=*}=random/place"); fi
  r=""; for s in main head; do
    (ulimit -v 8388608; cd "$S/clone" && env "${e[@]}" QA_LOGS_RACE_MS="$v" QA_LOGS_REMOTE="$w/r.git" timeout -k 5 600 "$S/$s/scripts/qa/save-log.sh" "$src" "$d" m > "$w/o" 2>&1); r+=" | $s exit $? $(head -c 150 "$w/o" | tr '\n' ' ')"; done
  printf '%q %s %s%s\n' "$v" $mode $p "$r"
done; done; done
echo "evaluated: $([ -e "$w/ran" ] && echo yes || echo no); branches on the remote: $(git -C "$w/r.git" for-each-ref | wc -l)"
# order against the other refusals of the call, with a malformed variable
o() { local n="$1"; shift; for s in main head; do (ulimit -v 8388608; cd "$S/clone" && env QA_LOGS_RACE_MS="1 2" QA_LOGS_REMOTE="$w/r.git" "$@" > /dev/null 2>&1); done; }
for s in main head; do for c in "missing-source $w/none evals/v/20261229T000000Z" "trend-folder $w/src evals/review/trend.md"; do set -- $c
 (ulimit -v 8388608; cd "$S/clone" && QA_LOGS_RACE_MS="1 2" QA_LOGS_REMOTE="$w/r.git" timeout -k 5 600 "$S/$s/scripts/qa/save-log.sh" "$2" "$3" > "$w/o" 2>&1); echo "$1 $s exit $? $(head -n 1 "$w/o" | cut -c1-120 | sed "s#$S#<scratch>#g")"; done; done
# well-formed edges land or give up as they should
for v in "0 0 0" "999999999 0 0" "0 999999999 999999999"; do for s in main head; do rm -rf "$w/r2.git"; git init -q --bare "$w/r2.git"
 (ulimit -v 8388608; cd "$S/clone" && QA_LOGS_RACE_MS="$v" QA_LOGS_REMOTE="$w/r2.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid nice -n 10 timeout -k 5 600 "$S/$s/scripts/qa/save-log.sh" "$w/src" evals/v/20261229T000000Z > "$w/o" 2>&1); echo "good [$v] $s exit $? $(head -n 1 "$w/o")"; done; done
rm -rf "$w"
