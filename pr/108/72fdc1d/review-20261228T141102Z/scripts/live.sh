#!/usr/bin/env bash
# live.sh <label> <args...>: one rebuild invocation of the head's script against the scratch bare repo
S=<scratch> label="$1"; shift
export QA_LOGS_REMOTE="$S/scratch.git"
echo "push/clone remote: $QA_LOGS_REMOTE" >&2
case "$QA_LOGS_REMOTE" in <scratch>/*) ;; *) echo refusing >&2; exit 99 ;; esac
rl() { gh api rate_limit --jq '"\(.resources.core.remaining) \(.resources.core.used)"'; }
{
  echo "== $label $(date -u +%FT%TZ) load $(cut -d' ' -f1 /proc/loadavg) allowance(remaining used) before: $(rl)"
  echo "args: $*"
  t0=$(date +%s)
  (cd "$S/clone" && ulimit -v 8388608 && GIT_AUTHOR_NAME=qa-review GIT_AUTHOR_EMAIL=qa-review@invalid GIT_COMMITTER_NAME=qa-review GIT_COMMITTER_EMAIL=qa-review@invalid nice -n 10 timeout -k 5 600 scripts/qa/rebuild-run-logs.sh "$@") 2>&1
  echo "rc=$? secs=$(( $(date +%s) - t0 )) allowance after: $(rl) tip: $(git -C "$S/scratch.git" rev-parse qa-logs)"
} | sed -E 's#/tmp/tmp\.[A-Za-z0-9]+#<scratch>#g' | tee -a "$S/logs/live.txt"
