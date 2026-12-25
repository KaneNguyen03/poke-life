#!/usr/bin/env bash
# counts.sh <qa-dir> <out-dir> [real]: the last line's two counts against what the stand-in remote and git wrapper saw.
set -uo pipefail
qa="$1"; out="$2"; real="${3:-}"; mkdir -p "$out"
w="$(mktemp -d)"
realgit="$(command -v git)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE QA_LOGS_RACE_MS
S="$qa/save-log.sh"
mkdir -p "$w/logs" && echo "hello" > "$w/logs/a.txt"
prep() { # prep <name> <fetch rule: none|after-first|every-other>
  git init -q --bare "$w/$1.git"
  (cd "$w/repo" && QA_LOGS_REMOTE="$w/$1.git" "$S" "$w/logs" "evals/seed/20261201T000000Z" >/dev/null 2>&1)
  printf '#!/bin/sh\necho x >> "%s"\necho "error: cannot lock ref '"'"'refs/heads/qa-logs'"'"': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222" >&2\nexit 1\n' "$w/$1.pushes" > "$w/$1.git/hooks/pre-receive"
  chmod 700 "$w/$1.git/hooks/pre-receive"; : > "$w/$1.pushes"; : > "$w/$1.fetches"; : > "$w/$1.failed"
  mkdir -p "$w/git-$1"
  printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*)\n  echo x >> "%s"; n=$(grep -c "" "%s")\n  case "%s" in\n    after-first) [ "$n" -gt 1 ] && { echo x >> "%s"; exit 128; } ;;\n    every-other) [ $((n %% 2)) = 0 ] && { echo x >> "%s"; exit 128; } ;;\n  esac ;;\nesac\nexec "%s" "$@"\n' \
    "$w/$1.fetches" "$w/$1.fetches" "$2" "$w/$1.failed" "$w/$1.failed" "$realgit" > "$w/git-$1/git"
  chmod 700 "$w/git-$1/git"
}
run() { # run <name> <QA_LOGS_RACE_MS>
  local rc=0 t0 t1 ld; ld="$(cut -d' ' -f1 /proc/loadavg)"; t0=$(date +%s%3N)
  (cd "$w/repo" && PATH="$w/git-$1:$PATH" QA_LOGS_REMOTE="$w/$1.git" QA_LOGS_RACE_MS="$2" "$S" "$w/logs" "evals/count/20261225T000001Z" > "$out/$1.out" 2>&1) || rc=$?
  t1=$(date +%s%3N)
  {
    printf '%s (QA_LOGS_RACE_MS=%s, load at start %s): exit %s after %s ms\n' "$1" "$2" "$ld" "$rc" "$((t1 - t0))"
    printf '    stand-in: pushes received and refused as a race %s; fetches of qa-logs %s, failed %s\n' "$(grep -c '' "$w/$1.pushes")" "$(grep -c '' "$w/$1.fetches")" "$(grep -c '' "$w/$1.failed")"
    printf '    printed: "push rejected" lines %s; "could not be fetched" lines %s; waits %s\n' "$(grep -c '^save-log: push rejected' "$out/$1.out")" "$(grep -c '^save-log: qa-logs could not be fetched' "$out/$1.out")" "$(grep -c '^save-log: trying again in' "$out/$1.out")"
    printf '    windows: %s\n' "$(sed -n 's/^save-log: trying again in [0-9.]* s (window \([0-9.]*\) s)$/\1/p' "$out/$1.out" | head -n 8 | paste -sd ' ')"
    tail -n 1 "$out/$1.out" | sed 's/^/    last: /'
  } >> "$out/summary.txt"
}
: >> "$out/summary.txt"
if [ -n "$real" ]; then
  prep allrace-real none; run allrace-real "240000 2000 8000"
else
  prep allrace none; run allrace "4000 100 400"
  prep onelost after-first; run onelost "4000 100 400"
  prep mixed every-other; run mixed "4000 100 400"
  prep mixed10 every-other; run mixed10 "10000 2000 8000"
fi
rm -rf "$w"
