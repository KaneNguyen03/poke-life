#!/usr/bin/env bash
# loop.sh <qa-dir> <out-dir> [real]: the retry loop's end, by run, against local bare repositories.
set -uo pipefail
qa="$1"; out="$2"; real="${3:-}"; mkdir -p "$out"
w="$(mktemp -d)"
realgit="$(command -v git)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE QA_LOGS_RACE_MS
S="$qa/save-log.sh"
mkdir -p "$w/logs" && echo "hello" > "$w/logs/a.txt"
norm() { sed -E "s#$w#<W>#g; s/[0-9a-f]{40}/<sha>/g; s#127\.0\.0\.1:[0-9]+#127.0.0.1:<port>#g"; }
seedb() { git init -q --bare "$w/$1.git"; (cd "$w/repo" && QA_LOGS_REMOTE="$w/$1.git" "$S" "$w/logs" "evals/seed/20261201T000000Z" >/dev/null 2>&1); }
run() { # run <case> <cmd...>: exit, elapsed ms, attempts, waits, last two lines
  local c="$1"; shift; local rc=0 t0 t1
  t0=$(date +%s%3N); (cd "$w/repo" && "$@" > "$out/$c.out" 2>&1) || rc=$?; t1=$(date +%s%3N)
  {
    printf '%s: exit %s after %s ms; push rejections %s; waits printed %s; fetch-failed lines %s\n' "$c" "$rc" "$((t1 - t0))" \
      "$(grep -c '^save-log: push rejected' "$out/$c.out")" "$(grep -c '^save-log: trying again in' "$out/$c.out")" "$(grep -c '^save-log: qa-logs could not be fetched' "$out/$c.out")"
    printf '    first waits: %s\n' "$(sed -n 's/^save-log: trying again in \([0-9.]*\) s$/\1/p' "$out/$c.out" | head -n 8 | tr '\n' ' ')"
    printf '    max wait: %s\n' "$(sed -n 's/^save-log: trying again in \([0-9.]*\) s$/\1/p' "$out/$c.out" | sort -g | tail -n 1)"
    tail -n 2 "$out/$c.out" | norm | cut -c1-400 | sed 's/^/    | /'
  } >> "$out/summary.txt"
}
: > "$out/summary.txt"
# A remote that refuses every push as a race.
mkrace() { seedb "$1"; printf '#!/bin/sh\necho "error: cannot lock ref '"'"'refs/heads/qa-logs'"'"': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222" >&2\nexit 1\n' > "$w/$1.git/hooks/pre-receive"; chmod 700 "$w/$1.git/hooks/pre-receive"; }
if [ -n "$real" ]; then
  mkrace race-real
  run L1-race-every-push-real-numbers env QA_LOGS_REMOTE="$w/race-real.git" "$S" "$w/logs" "evals/loop/20261225T000001Z"
else
  mkrace race1; run L1-race-every-push-4s env QA_LOGS_REMOTE="$w/race1.git" QA_LOGS_RACE_MS="4000 100 400" "$S" "$w/logs" "evals/loop/20261225T000001Z"
  mkrace race2; run L1b-race-every-push-10s-2s-window env QA_LOGS_REMOTE="$w/race2.git" QA_LOGS_RACE_MS="10000 2000 8000" "$S" "$w/logs" "evals/loop/20261225T000002Z"
  # The first push loses a race; every fetch after it fails, as when the remote goes down.
  seedb down; mkdir -p "$w/downgit"
  printf '#!/bin/sh\ncase " $* " in *" push "*) : > "%s" ;; esac\ncase " $* " in *" fetch -q --depth 1 "*) [ -e "%s" ] && { echo "fatal: unable to access the remote" >&2; exit 128; } ;; esac\nexec "%s" "$@"\n' "$w/down.pushed" "$w/down.pushed" "$realgit" > "$w/downgit/git"
  chmod 700 "$w/downgit/git"
  printf '#!/bin/sh\necho "error: cannot lock ref '"'"'refs/heads/qa-logs'"'"': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222" >&2\nexit 1\n' > "$w/down.git/hooks/pre-receive"; chmod 700 "$w/down.git/hooks/pre-receive"
  run L2-race-then-fetch-always-fails-4s env PATH="$w/downgit:$PATH" QA_LOGS_REMOTE="$w/down.git" QA_LOGS_RACE_MS="4000 100 400" "$S" "$w/logs" "evals/loop/20261225T000003Z"
  # A remote that hangs: a socket that is listened on and never answered.
  python3 -c 'import socket,sys,time; s=socket.socket(); s.bind(("127.0.0.1",0)); s.listen(64); print(s.getsockname()[1], flush=True); time.sleep(600)' > "$w/port" &
  hang=$!; sleep 1; port="$(cat "$w/port")"
  run L3-hang-on-first-fetch-bounded-by-probe-60s timeout -k 5 60 env QA_LOGS_REMOTE="http://127.0.0.1:$port/r.git" QA_LOGS_RACE_MS="4000 100 400" "$S" "$w/logs" "evals/loop/20261225T000004Z"
  # A remote that hangs on the push only: fetch works, push waits for ever.
  seedb hangpush; mkdir -p "$w/hanggit"; printf '#!/bin/sh\ncase " $* " in *" push "*) exec sleep 600 ;; esac\nexec "%s" "$@"\n' "$realgit" > "$w/hanggit/git"; chmod 700 "$w/hanggit/git"
  run L3b-hang-on-push-bounded-by-probe-30s timeout -k 5 30 env PATH="$w/hanggit:$PATH" QA_LOGS_REMOTE="$w/hangpush.git" QA_LOGS_RACE_MS="4000 100 400" "$S" "$w/logs" "evals/loop/20261225T000005Z"
  kill "$hang" 2>/dev/null; wait "$hang" 2>/dev/null
  # QA_LOGS_RACE_MS forms, on a remote that refuses every push as a race.
  i=10
  [ "${4:-}" = noforms ] || for v in "0 0 0" "1 1 1" "999999999 1 1" "3000 8000 2000" "1000000000 1 1" "1 2" "1 2 3 4" "a b c" " 1 2 3" "1 2 3 " "01 2 3" "1  2 3" $'1\t2\t3' $'1 2 3\n' "-1 2 3" "1e3 1 1" "" ; do
    i=$((i + 1)); mkrace "form$i"
    run "L5-form-$i [$(printf '%q' "$v")]" timeout -k 5 30 env QA_LOGS_REMOTE="$w/form$i.git" QA_LOGS_RACE_MS="$v" "$S" "$w/logs" "evals/loop/20261225T0000${i}Z"
  done
fi
rm -rf "$w"
