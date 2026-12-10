#!/usr/bin/env bash
# regress-v6.sh <rev>: a full tailnet IPv6 address followed by ": text", through that rev's ran, then saved alone with that rev's save-log.sh
S=/tmp/tmp.1HiEPmFnYu; rev="$1"; w="$(mktemp -d $S/priv/rg.XXXXXX)"
git -C $S/clone archive "$rev" scripts/qa | tar -x -C $w; q=$w/scripts/qa
sed -n '/^pass=0; fail=0$/,/^ran() {$/p' $q/qa.test.sh > $w/fns.sh; sed -n '/^ran() {$/,/^}$/p' $q/qa.test.sh | tail -n +2 >> $w/fns.sh
node -e 'const P=["fd"+"7a","115c","a1e0"].join(":");require("fs").writeFileSync(process.argv[1],`not ok 1 - reaches the peer\n  error: connect to ${P}:ab12:4843:cd96:6200:a: timed out after 3000 ms\n  peer ${P}:ab12:4843:cd96:6200:b:\n`)' $w/in.txt
mkdir -p $w/o; (cd $S/clone && here=$q t=$w/t bash -c 'mkdir -p "$t"; source "$1"; ran 1 "stub peer" "$2"' _ $w/fns.sh $w/in.txt) > $w/o/out.txt
git init -q --bare $w/remote.git
(cd $S/clone && unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY && QA_LOGS_REMOTE=$w/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $q/save-log.sh $w/o pr/1/abcdef0/review-1T1Z >/dev/null 2>&1); sv=$?
raw=$(grep -ciE 'fd7a:115c:a1e0' $w/o/out.txt)
echo "$rev: ran printed $(wc -l < $w/o/out.txt) lines, held back $(grep -c 'held back' $w/o/out.txt), placeholders $(grep -o '<tailnet address [0-9]*>' $w/o/out.txt | wc -l), lines still holding the tailnet prefix: $raw; save-log.sh on what ran printed, saved alone to a scratch remote: exit $sv"
rm -rf -- "$w"
