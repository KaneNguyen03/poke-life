#!/usr/bin/env bash
# race.sh <clone>: the race block's deadline checks of qa.test.sh, alone, under wrong changes of save-log.sh.
# Each change is made in the scratch clone, checked to have applied, and reverted with git checkout.
set -uo pipefail
C="$1"; S="$C/scripts/qa/save-log.sh"; Q="$C/scripts/qa/qa.test.sh"
T="$(mktemp -d)"; echo "probe folder $T"
a=$(grep -n '^cat > "\$t/racing.git/hooks/pre-receive"' "$Q" | cut -d: -f1)
b=$(grep -n 'the window starts at 0.1 s and doubles' "$Q" | cut -d: -f1)
save_fn="$(sed -n '/^save() /,/}$/p' "$Q" | head -n 1)"
echo "lines $a-$b of qa.test.sh; $save_fn"
{
  sed -n '1,16p' "$Q" | sed "s#^here=.*#here=$C/scripts/qa#"
  echo "$save_fn"
  echo 'mkdir -p "$t/logs"; echo "a log" > "$t/logs/a.txt"; git init -q --bare "$t/racing.git"'
  echo 'ok "$(QA_LOGS_REMOTE="$t/racing.git" save "$t/logs" "evals/racing/20261223T000000Z")" 0 "the remote gets a branch"'
  sed -n "${a},${b}p" "$Q"
  echo 'echo "passed $pass, failed $fail"'
} > "$T/block.sh"
run() {
  echo "--- $1"
  git -C "$C" diff --stat -- scripts/qa/save-log.sh | head -n 1
  [ "$1" = "as it is" ] || [ -n "$(git -C "$C" diff --name-only -- scripts/qa/save-log.sh)" ] || echo "THE CHANGE DID NOT APPLY"
  (cd "$C" && ulimit -v 8388608 && timeout -k 5 600 nice -n 10 bash "$T/block.sh") 2>&1 | grep -E '^(FAIL|passed)'
  git -C "$C" checkout -q -- scripts/qa/save-log.sh
}
run "as it is"
python3 -I - "$S" <<'PY'
import sys
p=sys.argv[1]; s=open(p).read()
l='deadline=$(($(date +%s%3N) + race_limit)) lost=0\n'
assert l in s
s=s.replace(l,'lost=0\n').replace('scan_limit=120\n','scan_limit=120\ndeadline=$(($(date +%s%3N) + race_limit))\n')
open(p,'w').write(s)
PY
run "deadline taken before the secret scan"
python3 -I - "$S" <<'PY'
import sys
p=sys.argv[1]; s=open(p).read()
s=s.replace('deadline=$(($(date +%s%3N) + race_limit)) lost=0\n','lost=0 deadline=\n')
s=s.replace('    left=$((deadline','    [ -n "$deadline" ] || deadline=$(($(date +%s%3N) + race_limit))\n    left=$((deadline')
open(p,'w').write(s)
PY
run "deadline taken at the first retry"
sed -i 's#^      exit 1\n    fi##; /could not push in/a\      /usr/bin/sleep 5' "$S"
run "a real 5 s wait after the deadline message"
sed -i 's#^    sleep "\$pause"$#    sleep "$pause"; /usr/bin/sleep 1#' "$S"
run "a real second more than printed, at each retry"
sed -i 's#+ race_limit)) lost=0#+ 2 * race_limit)) lost=0#' "$S"
run "control: the deadline doubled"
git -C "$C" status --porcelain
rm -rf "$T"; echo "removed $T"
