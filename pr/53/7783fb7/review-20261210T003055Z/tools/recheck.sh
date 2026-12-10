#!/usr/bin/env bash
# recheck.sh: (a) short-line straddle, (b) long-s with a keyword line, (d) round-4 cap; all through the head's ran
S=/tmp/tmp.RxHMPPvMfH; w="$(mktemp -d $S/priv/recheck.XXXXXX)"
git -C $S/clone archive 7783fb781bf0b478ce20142d76f543e5f802fb19 scripts/qa | tar -x -C $w
q=$w/scripts/qa
sed -n '/^pass=0; fail=0$/,/^ran() {$/p' $q/qa.test.sh > $w/fns.sh; sed -n '/^ran() {$/,/^}$/p' $q/qa.test.sh | tail -n +2 >> $w/fns.sh
git init -q --bare $w/remote.git; n=0
save() { n=$(( $(cat $w/n 2>/dev/null || echo 0) + 1 )); echo $n > $w/n; (cd $S/clone && unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY && QA_LOGS_REMOTE=$w/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $q/save-log.sh "$1" "pr/1/abcdef0/review-1T${n}Z" >/dev/null 2>&1); echo $?; }
runran() { (cd $S/clone && here=$q t=$w/t PATH="${3:-$PATH}" bash -c 'mkdir -p "$t"; source "$1"; ran "$4" "$2" "$3"; echo "counts $pass/$fail" >&2' _ $w/fns.sh "$1" "$2" "${4:-1}") 2>$w/counts; }
node -e '
const fs = require("fs"); const [dir] = process.argv.slice(1);
const svc = ["allure", "docker", "service"].join("-");
const link = `http://box.example:${4000 + 7013}/${svc}/projects/x/reports/5/index.html`;
const enc = Buffer.from(link).toString("base64");
const head = Buffer.byteLength("FAIL stub short (got 1, want 0)\n");
let out = "", pos = head; const lines = [];
for (let i = 0; ; i++) {
  const l = `     | ok   check ${String(i).padStart(6, "0")} passed with an ordinary line of test output`;
  if (pos + l.length + 1 > 125000 - 30) break;
  lines.push(`ok   check ${String(i).padStart(6, "0")} passed with an ordinary line of test output`); pos += l.length + 1;
}
lines.push("x".repeat(Math.max(0, 125000 - pos - 7 - Math.floor(enc.length * 0.4) - 1)) + " " + enc);
for (let i = 0; i < 200; i++) lines.push(`ok   trailing check ${i}`);
fs.writeFileSync(dir + "/short.txt", lines.join("\n") + "\n");
fs.writeFileSync(dir + "/longs.txt", "a failing check\nexpected " + link.replace("-service", "-ſervice") + "\n");
fs.writeFileSync(dir + "/kw.txt", "note: the stub sends nothing to " + svc + " today\n");
' $w
mkdir -p $w/a $w/ae $w/b1 $w/b2 $w/d
runran "stub short" $w/short.txt > $w/a/out.txt
echo "(a) short lines, link across byte 125,000 of ran's scan: printed lines $(wc -l < $w/a/out.txt), held back $(grep -c 'held back' $w/a/out.txt), longest line $(awk '{ if (length($0) > m) m = length($0) } END { print m }' $w/a/out.txt) bytes; saved alone: exit $(save $w/a); saved after 150 ok lines: exit $(cat $S/priv/prefix.txt $w/a/out.txt > $w/ae/qa-test.txt; save $w/ae)"
runran "stub long-s" $w/longs.txt > $w/b1/out.txt
echo "(b) a long-s report link: held back $(grep -c 'held back' $w/b1/out.txt); saved alone: exit $(save $w/b1); with one line that holds only the keyword, saved: exit $(cat $w/b1/out.txt $w/kw.txt > $w/b2/out.txt; save $w/b2)"
cnt=$w/round; echo 0 > $cnt; mkdir -p $w/stub
printf '#!/bin/sh\nr=$(( $(cat %s) + 1 )); echo $r > %s\nfor a; do case "$p" in --report-path) echo "[{\\"RuleID\\":\\"stub-rule\\",\\"StartLine\\":$r,\\"EndLine\\":$r}]" > "$a";; esac; p="$a"; done; exit 1\n' $cnt $cnt > $w/stub/gitleaks; chmod 700 $w/stub/gitleaks
printf 'l1\nl2\nl3\nl4\nl5\n' > $w/six.txt
runran "stub rounds" $w/six.txt "$w/stub:$PATH" > $w/d/out.txt
echo "(d) a stub gitleaks that flags a new line each round, on a 6-line output: $(cat $w/d/out.txt) [$(cat $w/counts)]"
rm -rf -- "$w"
