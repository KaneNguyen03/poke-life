#!/usr/bin/env bash
# refusals.sh <qa-dir> <out-dir>: every refusal of save-log.sh, before the push and on a retry, against local bare repositories.
set -uo pipefail
qa="$1"; out="$2"; mkdir -p "$out"
w="$(mktemp -d)"
realgit="$(command -v git)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE QA_LOGS_RACE_MS
norm() { sed -E "s#$w#<W>#g; s#/tmp/tmp\.[A-Za-z0-9]+#<tmp>#g; s/[0-9a-f]{40}/<sha>/g; s/trying again in [0-9.]+ s/trying again in <s> s/"; }
run() { # run <case> <expect-note> -- env... -- args...
  local c="$1"; shift
  local rc=0 t0 t1
  t0=$(date +%s%3N)
  (cd "$w/repo" && "$@" > "$out/$c.out" 2>&1) || rc=$?
  t1=$(date +%s%3N)
  printf "%s exit %s\n" "$c" "$rc" >> "$out/summary.txt"; printf "%s %s ms\n" "$c" "$((t1 - t0))" >> "$out/times.txt"
  norm < "$out/$c.out" | grep -v '^save-log: trying again in' | sed 's/^/    /' >> "$out/summary.txt"
}
bare() { rm -rf "$w/$1.git"; git init -q --bare "$w/$1.git"; }
seed() { # seed <bare>: qa-logs holding README.md and evals/seed/20261201T000000Z/a.txt
  rm -rf "$w/seedwt"; git clone -q "$w/$1.git" "$w/seedwt" 2>/dev/null
  git -C "$w/seedwt" checkout -q --orphan qa-logs
  printf '# qa-logs\n' > "$w/seedwt/README.md"; mkdir -p "$w/seedwt/evals/seed/20261201T000000Z"; echo seed > "$w/seedwt/evals/seed/20261201T000000Z/a.txt"
  git -C "$w/seedwt" add -A && git -C "$w/seedwt" commit -qm seed && git -C "$w/seedwt" push -q origin qa-logs
}
racer() { # racer <bare> <setup-command>: a commit on top of qa-logs, kept at refs/racer; the first push of save-log moves qa-logs to it
  rm -rf "$w/racewt"; git clone -q -b qa-logs "$w/$1.git" "$w/racewt"
  (cd "$w/racewt" && eval "$2") && git -C "$w/racewt" add -A && git -C "$w/racewt" commit -qm racer && git -C "$w/racewt" push -q origin HEAD:refs/heads/racer
  rm -f "$w/$1.mark"; mkdir -p "$w/racegit-$1"
  printf '#!/bin/sh\ncase " $* " in *" push "*) if [ ! -e "%s" ]; then : > "%s"; "%s" --git-dir="%s" update-ref refs/heads/qa-logs refs/heads/racer; fi ;; esac\nexec "%s" "$@"\n' \
    "$w/$1.mark" "$w/$1.mark" "$realgit" "$w/$1.git" "$realgit" > "$w/racegit-$1/git"
  chmod 700 "$w/racegit-$1/git"
}
mkdir -p "$w/logs" && echo "hello" > "$w/logs/a.txt"
mkdir -p "$w/logs2" && echo "hello" > "$w/logs2/a.txt" && echo "second" > "$w/logs2/b.txt"
mkdir -p "$w/other" && echo "other content" > "$w/other/a.txt"
tok="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"
mkdir -p "$w/secret" && echo "token=$tok" > "$w/secret/out.txt"
mkdir -p "$w/secname" && echo x > "$w/secname/$tok.txt"
mkdir -p "$w/envtok" && echo "x $tok" > "$w/envtok/env.txt"
mkdir -p "$w/unread" && echo x > "$w/unread/a.txt" && echo y > "$w/unread/b.txt" && chmod 000 "$w/unread/b.txt"
printf '\x00\x01\x02binary' > "$w/bin.dat"
mkdir -p "$w/attrs" && printf 'a\r\nb\r\n' > "$w/attrs/a.txt" && printf '* text\n' > "$w/attrs/.gitattributes"
mkdir -p "$w/ignore" && echo x > "$w/ignore/a.txt" && printf 'a.txt\n' > "$w/ignore/.gitignore"
mkdir -p "$w/crlf" && printf 'a\r\nb\r\n' > "$w/crlf/a.txt"
nogl="$(mktemp -d)"; for b in bash git node iconv timeout sed grep tr cut od tail mktemp cp chmod rm find sort xargs cat mkdir basename dirname sha256sum stat env date sleep head wc printf cmp; do p="$(command -v $b)" && ln -s "$p" "$nogl/$b"; done
nonode="$(mktemp -d)"; for b in bash git gitleaks iconv timeout sed grep tr cut od tail mktemp cp chmod rm find sort xargs cat mkdir basename dirname sha256sum stat env date sleep head wc printf cmp; do p="$(command -v $b)" && ln -s "$p" "$nonode/$b"; done
mkdir -p "$w/badgl" && printf '#!/bin/sh\nexit 2\n' > "$w/badgl/gitleaks" && chmod 700 "$w/badgl/gitleaks"
S="$qa/save-log.sh"
: > "$out/summary.txt"
# Before the push.
bare b1; export QA_LOGS_REMOTE="$w/b1.git"
run c01-layout env "$S" "$w/logs" random/place
run c02-dotdot env "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000000Z/../../x"
run c03-replace-other env QA_LOGS_REPLACE=qa-log.md "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000000Z"
run c04-replace-log env QA_LOGS_REPLACE=pr/1/abcdef0/review-20261129T000000Z "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000000Z"
run c05-nosrc env "$S" "$w/nope" "pr/1/abcdef0/review-20261129T000000Z"
run c06-trend-folder env "$S" "$w/logs" evals/review/trend.md
run c07-envtoken env GH_TOKEN="$tok" "$S" "$w/envtok" "pr/1/abcdef0/review-20261129T000001Z"
run c08-no-gitleaks env PATH="$nogl" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000002Z"
run c09-no-node env PATH="$nonode" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000003Z"
run c10-unreadable env "$S" "$w/unread" "pr/1/abcdef0/review-20261129T000004Z"
run c11-secret-file env "$S" "$w/secret" "pr/1/abcdef0/review-20261129T000005Z"
run c12-secret-name env "$S" "$w/secname" "pr/1/abcdef0/review-20261129T000006Z"
run c13-secret-message env "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000007Z" "qa-logs: $tok"
run c14-file-not-text env "$S" "$w/bin.dat" "pr/1/abcdef0/review-20261129T000008Z"
run c15-gitleaks-abnormal env PATH="$w/badgl:$PATH" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000009Z"
run c16-attrs-in-folder env "$S" "$w/attrs" "pr/1/abcdef0/review-20261129T000010Z"
run c17-ignore-in-folder env "$S" "$w/ignore" "pr/1/abcdef0/review-20261129T000011Z"
run c18-first-save env "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000012Z"
run c19-other-content env "$S" "$w/other" "pr/1/abcdef0/review-20261129T000012Z"
run c20-same-bytes env "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000012Z"
run c21-race-ms-letters env QA_LOGS_RACE_MS="a b c" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000013Z"
run c22-race-ms-with-bad-path env QA_LOGS_RACE_MS="1 2" "$S" "$w/logs" random/place
# The push and after it.
bare b2; seed b2; printf '#!/bin/sh\necho "error: denied by a policy of this remote" >&2\nexit 1\n' > "$w/b2.git/hooks/pre-receive"; chmod 700 "$w/b2.git/hooks/pre-receive"
run p01-push-not-a-race env QA_LOGS_REMOTE="$w/b2.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000020Z"
bare b3; seed b3; mkdir -p "$w/nofetch"; printf '#!/bin/sh\ncase " $* " in *" fetch -q origin qa-logs "*) exit 128 ;; esac\nexec "%s" "$@"\n' "$realgit" > "$w/nofetch/git"; chmod 700 "$w/nofetch/git"
run p02-not-asked-after-push env PATH="$w/nofetch:$PATH" QA_LOGS_REMOTE="$w/b3.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000021Z"
bare b4; seed b4; printf '#!/bin/sh\nread old new ref\n"%s" update-ref "$ref" "$old"\n' "$realgit" > "$w/b4.git/hooks/post-receive"; chmod 700 "$w/b4.git/hooks/post-receive"
run p03-not-held-after-push env QA_LOGS_REMOTE="$w/b4.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000022Z"
# On a retry: the first push loses to a racer whose commit is already on the remote.
bare r1; seed r1; racer r1 'mkdir -p evals/racer/20261201T000000Z && echo racer > evals/racer/20261201T000000Z/a.txt'
run r01-race-unrelated env PATH="$w/racegit-r1:$PATH" QA_LOGS_REMOTE="$w/r1.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000030Z"
git -C "$w/r1.git" log --format='%s|%P' qa-logs > "$out/r01.history"; git -C "$w/r1.git" ls-tree -r qa-logs > "$out/r01.tree"
bare r2; seed r2; racer r2 'mkdir -p pr/1/abcdef0/review-20261129T000031Z && echo hello > pr/1/abcdef0/review-20261129T000031Z/a.txt'
run r02-race-same-dest-same-bytes env PATH="$w/racegit-r2:$PATH" QA_LOGS_REMOTE="$w/r2.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000031Z"
git -C "$w/r2.git" log --format='%s|%P' qa-logs > "$out/r02.history"
bare r3; seed r3; racer r3 'mkdir -p pr/1/abcdef0/review-20261129T000032Z && echo different > pr/1/abcdef0/review-20261129T000032Z/a.txt'
run r03-race-same-dest-other-bytes env PATH="$w/racegit-r3:$PATH" QA_LOGS_REMOTE="$w/r3.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000032Z"
git -C "$w/r3.git" log --format='%s|%P' qa-logs > "$out/r03.history"
bare r4; seed r4; racer r4 'mkdir -p pr/1/abcdef0/review-20261129T000033Z && echo hello > pr/1/abcdef0/review-20261129T000033Z/a.txt'
run r04-race-same-dest-subset env PATH="$w/racegit-r4:$PATH" QA_LOGS_REMOTE="$w/r4.git" "$S" "$w/logs2" "pr/1/abcdef0/review-20261129T000033Z"
git -C "$w/r4.git" log --format='%s|%P' qa-logs > "$out/r04.history"; git -C "$w/r4.git" ls-tree -r qa-logs pr > "$out/r04.tree"
bare r5; seed r5; racer r5 'printf "* text\n" > .gitattributes'
run r05-race-root-gitattributes env PATH="$w/racegit-r5:$PATH" QA_LOGS_REMOTE="$w/r5.git" "$S" "$w/crlf" "pr/1/abcdef0/review-20261129T000034Z"
git -C "$w/r5.git" log --format='%s|%P' qa-logs > "$out/r05.history"
bare r6; seed r6; racer r6 'printf "pr/\n" > .gitignore'
run r06-race-root-gitignore env PATH="$w/racegit-r6:$PATH" QA_LOGS_REMOTE="$w/r6.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000035Z"
git -C "$w/r6.git" log --format='%s|%P' qa-logs > "$out/r06.history"
bare r7; seed r7; racer r7 'mkdir -p evals/racer/20261201T000000Z && echo racer > evals/racer/20261201T000000Z/a.txt'
printf '#!/bin/sh\necho "error: denied by a policy of this remote" >&2\nexit 1\n' > "$w/r7.git/hooks/pre-receive"; chmod 700 "$w/r7.git/hooks/pre-receive"
run r07-race-then-not-a-race env PATH="$w/racegit-r7:$PATH" QA_LOGS_REMOTE="$w/r7.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000036Z"
bare r8; seed r8; racer r8 'mkdir -p evals/racer/20261201T000000Z && echo racer > evals/racer/20261201T000000Z/a.txt'
run r08-race-then-secret-env env GH_TOKEN="$tok" PATH="$w/racegit-r8:$PATH" QA_LOGS_REMOTE="$w/r8.git" "$S" "$w/logs" "pr/1/abcdef0/review-20261129T000037Z"
grep -cF -- "$tok" "$out"/*.out | grep -v ':0$' > "$out/token-printed.txt" || echo "the fake token is printed in no output" > "$out/token-printed.txt"
chmod -R u+w "$w" "$nogl" "$nonode"; rm -rf "$w" "$nogl" "$nonode"
