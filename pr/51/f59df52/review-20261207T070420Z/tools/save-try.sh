#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.GSpUVA5OMX
cd $S/clone
remote=$S/save-try-remote.git
[ -d "$remote" ] || git init -q --bare "$remote"
n=0
for w in W1 W2 W3 W4 W5; do
  n=$((n + 1))
  d=$S/save-try/$w
  mkdir -p "$d"
  cp "$S/logs/wrap/$w-qa-test.txt" "$d/qa-test.txt"
  echo "== $w"
  node $S/bin/scan-output.mjs "$d/qa-test.txt"
  gitleaks dir "$d" -c .gitleaks.toml --redact --no-banner --report-format json --report-path "$S/save-try/$w-gitleaks.json" > /dev/null 2>&1
  echo "gitleaks exit $? findings $(node -e 'const r=require(process.argv[1]);console.log(r.length, JSON.stringify([...new Set(r.map(x=>x.RuleID))]), JSON.stringify(r.map(x=>x.StartLine)))' "$S/save-try/$w-gitleaks.json")"
  QA_LOGS_REMOTE="$remote" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid \
    scripts/qa/save-log.sh "$d" "pr/51/f59df52/review-20261207T00000${n}Z" > "$S/save-try/$w-save.txt" 2>&1
  echo "save-log exit $?: $(grep -m2 -E 'save-log|may not|saved|leak' "$S/save-try/$w-save.txt" | tr '\n' ' ' | cut -c1-240)"
done
