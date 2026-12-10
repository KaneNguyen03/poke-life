#!/usr/bin/env bash
# e2e-straddle.sh: temporary edit of scratch.test.sh (a wrapped file) so its failing output carries an encoded link across byte 125,000 of ran's scan, then a whole qa.test.sh
S=/tmp/tmp.1HiEPmFnYu; c=$S/clone; out=$S/logs/e2e-straddle; mkdir -p $out
git -C $c checkout -q -- scripts/qa
node -e '
const fs = require("fs"); const f = process.argv[1];
const t = fs.readFileSync(f, "utf8");
const anchor = "ok() { if [ \"$1\" = \"$2\" ]; then pass=$((pass + 1)); echo \"ok   $3\"; else fail=$((fail + 1)); echo \"FAIL $3 (got $1, want $2)\"; fi; }\n";
if (!t.includes(anchor)) process.exit(1);
fs.writeFileSync(f, t.replace(anchor, anchor + "node \"" + process.argv[2] + "\" \"FAIL scratch.sh self-test (scratch.sh self-test: 72/73 passed) (got 1, want 0)\"\nok 1 0 \"e2e: a failing case whose output carries one long line\"\n"));
' $c/scripts/qa/scratch.test.sh $S/tools/straddle-line.mjs || { echo "edit failed"; exit 1; }
git -C $c diff > $out/change.diff
$S/tools/gate.sh > $out/gate.txt
GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $S/tools/run.sh $S/priv/e2e-qa-test.txt bash scripts/qa/qa.test.sh > /dev/null
git -C $c checkout -q -- scripts/qa
f=$S/priv/e2e-qa-test.txt
{
  cat $out/gate.txt
  echo "summary: $(grep 'qa scripts self-test' $f)"
  echo "the scratch.sh FAIL line: $(grep -c '^FAIL scratch.sh self-test (scratch.sh self-test: 72/73 passed)' $f)"
  echo "lines held back in the whole log: $(grep -c 'held back by the log guard' $f); guard failure lines: $(grep -c '^FAIL <held back' $f)"
  echo "longest printed line: $(awk '{ if (length($0) > m) m = length($0) } END { print m }' $f) bytes"
  d="$(mktemp -d $S/priv/e2e.XXXXXX)"; cp $f $d/file.txt
  (cd $c && gitleaks dir $d --no-banner --redact --log-level error --ignore-gitleaks-allow -c scripts/qa/gitleaks-logs.toml --report-format json --report-path $d.json >/dev/null 2>&1); echo "gitleaks (save-log.sh's flags) on the whole printed log: exit $? $(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).map(x=>x.RuleID+(x.Tags.some(t=>t.startsWith("decoded"))?"(decoded)":"")+" line "+x.StartLine).join(", "))' $d.json)"
  git init -q --bare $d/remote.git; mkdir $d/src; cp $f $d/src/qa-test.txt
  (cd $c && unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY && QA_LOGS_REMOTE=$d/remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid scripts/qa/save-log.sh $d/src pr/1/abcdef0/review-1T1Z >/dev/null 2>&1); echo "save-log.sh on the whole printed log: exit $?"
  rm -rf -- "$d" "$d.json"
} | tee $out/summary.txt
