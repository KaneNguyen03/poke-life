#!/usr/bin/env bash
# usage: e2e-run.sh <label> [command...]  (default: npm run test:e2e)
S=<scratch>; C=$S/clone; label=$1; shift
[ $# -gt 0 ] || set -- npm run test:e2e
$S/waitload.sh > /dev/null
load=$(cut -d' ' -f1 /proc/loadavg)
start=$(date +%s.%N)
(cd $C && "$@") > $S/logs/e2e/$label.txt 2>&1
code=$?
end=$(date +%s.%N)
sleep 2
left=$(for p in /proc/[0-9]*; do d=$(readlink $p/cwd 2>/dev/null) || continue; case "$d" in $C|$C/*) echo "${p#/proc/} $(tr '\0' ' ' < $p/cmdline | cut -c1-80)";; esac; done | grep -v "^$$ " )
pw=$(grep -E '^\s+[0-9]+ (passed|failed|flaky)|passed \(|failed' $S/logs/e2e/$label.txt | tr -s ' ' | tr '\n' ';')
echo "$label exit=$code total=$(printf '%.0f' $(echo "$end - $start" | bc))s load=$load playwright: $pw"
echo "  processes left with cwd in the clone: ${left:-none}"
echo "  git status: $(cd $C && git status --short | tr '\n' ' ')"
echo "  ports: $(ss -ltn | grep -c -E ':(<port>|<port>)\b') listeners on the clone's api/web ports"
