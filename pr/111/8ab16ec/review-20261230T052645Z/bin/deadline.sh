#!/usr/bin/env bash
# deadline.sh: when does each fetch and push begin, against the deadline? main beside head.
# real: the machine's clock, a fetch that takes about 1 s; exact/under: a stand-in clock that only sleep moves, so the look after a cut wait reads the deadline itself, or 1 ms before it.
S=<scratch>; w="$(mktemp -d "$S/dl.XXXXXX")"; unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY; real="$(command -v git)"
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
mkdir -p "$w/src" "$w/real" "$w/sim"; echo x > "$w/src/a.txt"; "$real" init -q --bare "$w/r.git"
(cd "$S/clone" && QA_LOGS_REMOTE="$w/r.git" "$S/main/scripts/qa/save-log.sh" "$w/src" evals/seed/20261229T000000Z > /dev/null 2>&1) || echo seed failed
mk() { # dir now-command fetchsleep
cat > "$1/git" <<X
#!/bin/sh
n() { echo "\$1 \$((\$($2) - \$(head -n 1 "$w/reads")))" >> "$w/log"; }
case " \$* " in
 *" fetch -q --depth 1 "*) n fetch; /usr/bin/sleep $3 ;;
 *" push -q --no-verify "*) n push; echo "error: cannot lock ref 'refs/heads/qa-logs'" >&2; exit 1 ;;
esac
exec "$real" "\$@"
X
}
mk "$w/real" "/usr/bin/date +%s%3N" 1; mk "$w/sim" "cat $w/now" 0
printf '#!/bin/sh\n[ "$*" = +%%s%%3N ] || exec /usr/bin/date "$@"\nx=$(/usr/bin/date +%%s%%3N); echo $x >> "%s"; echo "look $((x - $(head -n 1 "%s")))" >> "%s"; echo $x\n' "$w/reads" "$w/reads" "$w/log" > "$w/real/date"
printf '#!/bin/sh\n[ "$*" = +%%s%%3N ] || exec /usr/bin/date "$@"\nx=$(cat "%s"); echo $x >> "%s"; echo "look $((x - $(head -n 1 "%s")))" >> "%s"; echo $x\n' "$w/now" "$w/reads" "$w/reads" "$w/log" > "$w/sim/date"
cat > "$w/sim/sleep" <<X
#!/bin/sh
ms="\$(awk -v s="\$1" 'BEGIN { printf "%d", s * 1000 + 0.5 }')"; now="\$(cat "$w/now")"; end="\$((\$(head -n 1 "$w/reads") + 4000))"; to="\$((now + ms))"
[ "\$(cat "$w/under")" = 1 ] && [ ! -e "$w/didunder" ] && [ "\$to" -ge "\$end" ] && { to="\$((end - 1))"; : > "$w/didunder"; }
[ "\$to" -gt "\$now" ] || to="\$((now + 1))"
echo "\$to" > "$w/now"
X
chmod 700 "$w"/real/* "$w"/sim/*
go() { # label script dir race limit
  rm -f "$w/reads" "$w/log" "$w/didunder"; : > "$w/reads"; : > "$w/log"; /usr/bin/date +%s%3N > "$w/now"
  (ulimit -v 8388608; cd "$S/clone" && PATH="$w/$3:$PATH" QA_LOGS_REMOTE="$w/r.git" QA_LOGS_RACE_MS="$4" nice -n 10 timeout -k 5 600 "$S/$2/save-log.sh" "$w/src" evals/d/20261229T000000Z > "$w/o" 2>&1); rc=$?
  echo "$1 $2 exit=$rc load=$(cut -d' ' -f1 /proc/loadavg) deadline=$5 fetches>=deadline=$(awk -v l=$5 '$1=="fetch"&&$2>=l{printf "+%d ",$2-l}' "$w/log") pushes>=deadline=$(awk -v l=$5 '$1=="push"&&$2>=l{printf "+%d ",$2-l}' "$w/log") tries=$(grep -c '^push' "$w/log") last-look=$(($(grep look "$w/log" | tail -n 1 | cut -d' ' -f2) - $5)) tail: $(tail -n 5 "$w/log" | paste -sd ,)"
}
for i in 1 2 3 4 5 6; do for s in main head; do go real-slow-fetch $s/scripts/qa real "8000 1000 4000" 8000; done; done
echo 0 > "$w/under"; for i in 1 2 3; do for s in main head; do go exact $s/scripts/qa sim "4000 100 400" 4000; done; done
echo 1 > "$w/under"; for i in 1 2 3; do for s in main head; do go one-ms-before $s/scripts/qa sim "4000 100 400" 4000; done; done
echo 0 > "$w/under"; for s in main head; do go zero $s/scripts/qa sim "0 100 400" 0; done
rm -rf "$w"
