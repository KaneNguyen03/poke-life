#!/usr/bin/env bash
# scan.sh <guard-dir> <src> -> prints "exit <rc>" then "finding <file> <line> <rule>" per finding
S=<scratch>
g="$1"; src="$2"
dest="pr/86/abcdef0/fix-$(date +%s%N)"
out="$(cd $S/clone && env -u GH_TOKEN -u GITHUB_TOKEN QA_LOGS_REMOTE=$S/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid "$g/save-log.sh" "$src" "$dest" 2>&1)"; rc=$?
echo "exit $rc"
awk '/^RuleID:/{r=$2} /^File:/{f=$2} /^Line:/{print "finding", f, $2, r}' <<<"$out"
grep -E '^save-log:|^saved:' <<<"$out" | sed "s#$S#<scratch>#g"
