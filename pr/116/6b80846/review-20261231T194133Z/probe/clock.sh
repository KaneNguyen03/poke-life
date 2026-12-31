#!/usr/bin/env bash
# clock.sh: the two pinned saves on the correct script, from start values and RANDOM values of my choosing,
# with every bash that sources the BASH_ENV file named.
S=<scratch>/work; here=$S/mclone/scripts/qa
python3 -I "$S/probe/cut.py" "$S/head.test.sh" "$here" "$S/out/clock-full.sh" race || exit 1
# the block up to and with racing(), without its checks, then my own loop
awk '/^ok / { next } /^mkdir -p "\$t\/git-nofetch"/ { exit } { print }' "$S/out/clock-full.sh" | sed 's/^racing() { date +%s%3N > /racing() { echo "$START" > /' > "$S/out/clock.sh"
cat >> "$S/out/clock.sh" <<'IN'
(QA_LOGS_REMOTE="$t/racing.git"; mv "$t/racing.git/hooks/pre-receive" "$t/h"; save "$t/logs" "evals/racing/20261223T000000Z"; mv "$t/h" "$t/racing.git/hooks/pre-receive")
draw() { printf 'echo "$BASHPID ${BASH_SOURCE[1]:-?} $0" >> "%s"\nunset RANDOM; RANDOM=%s\n' "$t/sourced" "$1" > "$t/draw"; }
one() { : > "$t/sourced"; rm -f "$t/racing.tries"; draw "$2"; START=$1
  rc="$(BASH_ENV="$t/draw" racing p "1000 100 400")"
  w="$(sed -n 's/^save-log: trying again in \([0-9.]*\) s .*/\1/p' "$t/racing.outp" | paste -sd ' ')"
  [ "${#w}" -le 90 ] || w="$(wc -w <<<"$w") waits of ${w%% *}"
  echo "start=$1 RANDOM=$2: $w | last reading +$(awk 'NR == 1 {f = $1} END {print $1 - f}' "$t/clock.logp") | $(grep -c '' "$t/clock.logp") readings | exit $rc $(grep -c 'could not push in 1 s' "$t/racing.outp") | sourced by: $(sed -E 's/^[0-9]+ //; s#[^ ]*/##g' "$t/sourced" | sort | uniq -c | tr -s ' ' | paste -sd ';')"; }
for s in 1798736400000 1798736400500 1798736400999 1798736399700 999999999500 1 0; do for r in 32767 16384; do one $s $r; done; done
for r in 0 1 16383 32766; do one 1798736400999 $r; done
IN
(cd "$here" && ulimit -v 8388608 && exec nice -n 10 timeout -k 5 600 bash "$S/out/clock.sh") 2>&1
echo "exit $?"
