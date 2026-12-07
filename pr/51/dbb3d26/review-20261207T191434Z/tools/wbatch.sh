#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.w4iPIPuJhh
G=$S/bin/gate.sh
mkdir -p $S/logs/wrap $S/private/save-try
remote=$S/private/save-try-remote.git
[ -d "$remote" ] || git init -q --bare "$remote"
n=0
for w in W1 W2 W3 W4 W5 W6; do
  n=$((n + 1))
  echo "== $w"
  git -C $S/mut checkout -q -- scripts
  node $S/bin/mutate.mjs $S/mut $w > /dev/null
  git -C $S/mut diff -- scripts > $S/logs/wrap/$w-change.diff
  s=$(date +%s)
  (cd $S/mut && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $G bash scripts/qa/qa.test.sh) > $S/private/save-try/$w.txt 2> $S/logs/wrap/$w-gate.txt
  echo "qa.test.sh exit $? in $(( $(date +%s) - s ))s"
  git -C $S/mut checkout -q -- scripts
  grep -nE "^FAIL|^qa scripts self-test" $S/private/save-try/$w.txt | cut -c1-200
  d=$S/private/save-try/$w-dir; mkdir -p $d; cp $S/private/save-try/$w.txt $d/qa-test.txt
  (cd $S/clone && for cfg in .gitleaks.toml scripts/qa/gitleaks-logs.toml; do
    gitleaks dir $d -c $cfg --redact --no-banner --report-format json --report-path $S/private/save-try/$w-$(basename $cfg).json > /dev/null 2>&1
    echo "gitleaks $cfg: exit $? $(node -e 'const r=require(process.argv[1]); console.log(JSON.stringify(r.map(x=>x.RuleID+"@"+x.StartLine)))' $S/private/save-try/$w-$(basename $cfg).json)"
  done)
  node $S/oldtools/scan-output.mjs $d/qa-test.txt
  (cd $S/clone && QA_LOGS_REMOTE="$remote" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid \
    scripts/qa/save-log.sh $d "pr/51/dbb3d26/review-20261207T00000${n}Z" > $S/private/save-try/$w-save.txt 2>&1; echo "save-log exit $?: $(grep -m1 -E 'saved:|nothing was saved|may not' $S/private/save-try/$w-save.txt)")
  ps -eo pid=,args= | grep -F "$S/tmp/" | grep -v grep || echo "no process of the run left"
done
echo "wbatch done"
