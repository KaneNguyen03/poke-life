#!/usr/bin/env bash
S=<scratch>; C=$S/clone; label=$1; shift
[ $# -gt 0 ] || set -- npm run test:e2e
$S/waitload.sh > /dev/null
load=$(cut -d' ' -f1 /proc/loadavg)
start=$(date +%s)
(cd $C && "$@") > $S/logs/e2e/$label.txt 2>&1
code=$?
end=$(date +%s)
sleep 2
left=$(for p in /proc/[0-9]*; do d=$(readlink $p/cwd 2>/dev/null) || continue; case "$d" in $C|$C/*) echo "${p#/proc/}";; esac; done | tr '\n' ' ')
pw=$(grep -E '^\s+[0-9]+ (passed|failed|flaky)' $S/logs/e2e/$label.txt | tr -s ' ' | tr '\n' ';')
api_port=$(cd $C && node scripts/dev-env.mjs --get PORT); web_port=$(cd $C && node scripts/dev-env.mjs --get POKE_WEB_PORT)
echo "$label exit=$code total=$((end - start))s load=$load playwright:$pw"
echo "  processes left with cwd in the clone: ${left:-none}; listeners on the clone's two ports: $(ss -ltn | grep -c -E ":($api_port|$web_port)\b"); git status: $(cd $C && git status --short | tr '\n' ' ')"
