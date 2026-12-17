#!/usr/bin/env bash
set -u
S=<scratch>
while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -ge 6 ]; do sleep 30; done
mkdir -p $S/probe/tree-tmp
echo "start-load $(cut -d' ' -f1 /proc/loadavg)" > $S/logs/qa-logs-tree-head.txt
start=$(date +%s)
( cd $S/clone && env -u GH_TOKEN -u GITHUB_TOKEN -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_API_KEY PATH=$S/stubs/timed:$PATH TMPDIR=$S/probe/tree-tmp \
  QA_LOGS_REMOTE=$S/probe/qalogs-remote.git GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid \
  bash $S/head-qa/scripts/qa/save-log.sh $S/qa-logs-tree evals/qa-logs-check/20261212T030000Z ) > $S/logs/qa-logs-tree-head.out 2>&1
code=$?; end=$(date +%s)
{
  echo "command: head save-log.sh over qa-logs at $(git -C $S/qa-logs-ro rev-parse --short HEAD) (files read-only, folders writable), to a throwaway remote"
  echo "files in the tree: $(find $S/qa-logs-tree -type f | wc -l)"
  echo "exit: $code, seconds: $((end - start))"
  echo "the gitleaks step: $(cat $S/logs/tree-gitleaks-time.txt 2>/dev/null)"
  echo "files committed: $(git --git-dir $S/probe/qalogs-remote.git ls-tree -r --name-only qa-logs -- evals/qa-logs-check/20261212T030000Z 2>/dev/null | wc -l)"
  echo "refusal lines: $(grep -c 'did not report it as read\|no scan copy\|git would commit' $S/logs/qa-logs-tree-head.out)"
  echo "finding blocks printed: $(grep -c '^RuleID:' $S/logs/qa-logs-tree-head.out)"
  echo "temp folders left: $(ls -A $S/probe/tree-tmp | wc -l)"
  echo "--- output (temp paths masked)"
  sed -E "s#$S#<scratch>#g; s#/tmp/[A-Za-z0-9._-]+#<temporary-path>#g" $S/logs/qa-logs-tree-head.out | grep -v '^commit:\|^url:'
} >> $S/logs/qa-logs-tree-head.txt
rm -f $S/logs/qa-logs-tree-head.out
cd $S/tools && python3 mutants2.py > $S/logs/mutants2-progress.txt 2>&1
echo "chain done" >> $S/logs/mutants2-progress.txt
