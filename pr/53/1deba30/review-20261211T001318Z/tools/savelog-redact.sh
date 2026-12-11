#!/usr/bin/env bash
# savelog-redact.sh <rev>: save-log.sh (that rev) on a log holding tailnet IPv6 addresses, to a scratch remote; does its printout hold any group of the address?
S=<scratch>; rev="$1"; w="$(mktemp -d $S/priv/sr.XXXXXX)"
git -C $S/clone archive "$rev" scripts/qa | tar -x -C $w; q=$w/scripts/qa
[ -n "${2:-}" ] && node $S/tools/mutants.mjs $w "$2" >/dev/null
node -e 'const P=["fd"+"7a","115c","a1e0"].join(":");require("fs").mkdirSync(process.argv[1]+"/src",{recursive:true});require("fs").writeFileSync(process.argv[1]+"/src/run.txt",`connect to ${P}:ab12:4843:cd96:6200:a: timed out\npeer ${P}:be7a::4c2d up\n`)' $w
git init -q --bare $w/remote.git
(cd $S/clone && unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY && QA_LOGS_REMOTE=$w/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $q/save-log.sh $w/src pr/1/abcdef0/review-1T1Z) > $w/printed.txt 2>&1; code=$?
echo "${rev:0:7}${2:+ with $2}: save-log.sh exit $code; findings printed: $(grep -c '^RuleID:' $w/printed.txt); lines holding the prefix: $(grep -ciE 'fd7a:115c:a1e0' $w/printed.txt); holding a later group of the full address: $(grep -cE '4843|cd96|6200' $w/printed.txt); of the compressed one: $(grep -cE 'be7a|4c2d' $w/printed.txt)"
rm -rf -- "$w"
