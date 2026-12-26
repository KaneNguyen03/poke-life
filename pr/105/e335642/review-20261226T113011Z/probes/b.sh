#!/usr/bin/env bash
# b.sh: run list and log read failures against head's archive-review.sh (stub gh, scratch bare repository).
P=<scratch>/p3; Q=<scratch>/clone/scripts/qa
source <scratch>/p2/harness.sh
k=0
probe() { # probe <name> <run-list body> <run-view body>
  k=$((k + 1)); local id=$((5000 + k)) at
  at="$(date -u -d "2026-12-06T00:00:00Z + $id seconds" +%Y-%m-%dT%H:%M:%SZ)"
  review 60 "$id" "$at"
  printf '#!/bin/sh\n%s\n' "$2" > "$P/run-list"; printf '#!/bin/sh\n%s\n' "$3" > "$P/run-view"; chmod 700 "$P/run-list" "$P/run-view"
  local dest="pr/60/1234567/review-$(date -u -d "$at" +%Y%m%dT%H%M%SZ)" rc=0 s0
  s0=$(date +%s)
  ( ulimit -v 8388608; run timeout -k 5 600 "$Q/archive-review.sh" 60 "$id" ) > "$P/b-$k.out" 2>&1 || rc=$?
  {
    echo "### $1"
    echo "exit $rc, $(( $(date +%s) - s0 )) s; last lines:"; tail -n 3 "$P/b-$k.out" | cut -c1-260 | sed 's/^/    /'
    if git -C "$P/arch.git" cat-file -e "qa-logs:$dest" 2>/dev/null; then
      echo "saved: $(git -C "$P/arch.git" ls-tree --name-only "qa-logs:$dest" | grep -c '^run-') run logs, ci-runs.txt lines $(git -C "$P/arch.git" show "qa-logs:$dest/ci-runs.txt" 2>/dev/null | grep -c ' run '), expired $(git -C "$P/arch.git" grep -l '^log expired$' qa-logs -- "$dest" 2>/dev/null | wc -l)"
    else echo "nothing saved"; fi
  } >> "$P/b.txt"
}
VIEW_OK='case "$*" in *--log*) echo "log of run $1" ;; *) echo "CI run $1: success" ;; esac'
probe "run list: HTTP 403 rate limit, exit 1" 'echo "HTTP 403: API rate limit exceeded for installation ID 1 (https://api.github.com/repos/o/r/actions/runs?head_sha=x)" >&2; exit 1' "$VIEW_OK"
probe "run list: HTTP 502, exit 1" 'echo "HTTP 502: Bad Gateway (https://api.github.com/repos/o/r/actions/runs)" >&2; exit 1' "$VIEW_OK"
probe "run list: not logged in, exit 4" 'echo "To get started with GitHub CLI, please run:  gh auth login" >&2; exit 4' "$VIEW_OK"
probe "run list: network error, exit 1" 'echo "error connecting to api.github.com" >&2; exit 1' "$VIEW_OK"
probe "run list: killed by a signal (143)" 'kill -TERM $$' "$VIEW_OK"
probe "run list: some ids printed, then exit 1" 'echo 301; echo 302; echo "HTTP 502: Bad Gateway" >&2; exit 1' "$VIEW_OK"
probe "run list: exit 0, nothing printed (no runs)" 'exit 0' "$VIEW_OK"
LIMIT='n=20; while [ $# -gt 0 ]; do [ "$1" = --limit ] && n="$2"; shift; done'
probe "21 runs" "$LIMIT; seq 401 421 | head -n \"\$n\"" "$VIEW_OK"
probe "999 runs" "$LIMIT; seq 1001 1999 | head -n \"\$n\"" "$VIEW_OK"
probe "1000 runs" "$LIMIT; seq 1001 2000 | head -n \"\$n\"" "$VIEW_OK"
probe "run view --json fails for run 502 of 3" 'printf "501\n502\n503\n"' 'case "$*" in *--log*) echo "log of run $1" ;; *) [ "$1" = 502 ] && { echo "HTTP 502: Bad Gateway (https://api.github.com/repos/o/r/actions/runs/502)" >&2; exit 1; }; echo "CI run $1: success" ;; esac'
probe "log read: HTTP 410 (expired)" 'echo 601' 'case "$*" in *--log*) echo "failed to get run log: HTTP 410: Server Error (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: HTTP 410 with no message (gh 2.107 form)" 'echo 602' 'case "$*" in *--log*) echo "failed to get run log: HTTP 410 (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: 410 on the second line of stderr" 'echo 603' 'case "$*" in *--log*) echo "warning: something" >&2; echo "failed to get run log: HTTP 410: Server Error" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: log not found (404, deleted?)" 'echo 604' 'case "$*" in *--log*) echo "failed to get run log: log not found" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: gh 2.107, a cancelled job that never started" 'echo 605' 'case "$*" in *--log*) echo "log not found: 159692814938" >&2; exit 1 ;; *) echo "CI run $1: cancelled" ;; esac'
probe "log read: HTTP 403 rate limit" 'echo 606' 'case "$*" in *--log*) echo "failed to get run log: HTTP 403: API rate limit exceeded (https://api.github.com/repos/o/r/actions/runs/$1/logs)" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: run still in progress" 'echo 607' 'case "$*" in *--log*) echo "run $1 is still in progress; logs will be available when it is complete" >&2; exit 1 ;; *) echo "CI run $1: in_progress" ;; esac'
probe "log read: exit 0, nothing printed (gh 2.45 on a job-level zip)" 'echo 608' 'case "$*" in *--log*) exit 0 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: exit 1, nothing on stderr" 'echo 609' 'case "$*" in *--log*) exit 1 ;; *) echo "CI run $1: success" ;; esac'
probe "log read: text with HTTP 410 not at the start of a line" 'echo 610' 'case "$*" in *--log*) echo "too many API requests; HTTP 410 seen" >&2; exit 1 ;; *) echo "CI run $1: success" ;; esac'
