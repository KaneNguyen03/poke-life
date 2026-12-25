#!/usr/bin/env bash
# http-token.sh <qa-dir> <out-dir>: does any line save-log.sh prints carry the credential of the remote's URL?
# A fake credential, a local git http-backend behind Python's CGI server, and a closed port.
set -uo pipefail
qa="$1"; out="$2"; mkdir -p "$out"
w="$(mktemp -d)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE QA_LOGS_RACE_MS
fake="FAKEcred$(head -c 30 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 20)"
mkdir -p "$w/logs" && echo "hello" > "$w/logs/a.txt"
mkdir -p "$w/srv/cgi-bin" "$w/root"
git init -q --bare "$w/root/r.git"
git config --file "$w/root/r.git/config" http.receivepack true
printf '#!/bin/sh\nexport GIT_PROJECT_ROOT="%s" GIT_HTTP_EXPORT_ALL=1\nexec git http-backend\n' "$w/root" > "$w/srv/cgi-bin/git"
chmod 755 "$w/srv/cgi-bin/git"
(cd "$w/srv" && exec python3 -c 'import http.server,sys
class H(http.server.CGIHTTPRequestHandler):
    cgi_directories=["/cgi-bin"]
    def log_message(self,*a): pass
s=http.server.ThreadingHTTPServer(("127.0.0.1",0),H); print(s.server_address[1],flush=True); s.serve_forever()' > "$w/port" 2>/dev/null) &
srv=$!; sleep 1; port="$(cat "$w/port")"
closed="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
url="http://x-access-token:$fake@127.0.0.1:$port/cgi-bin/git/r.git"
S="$qa/save-log.sh"
run() { local c="$1"; shift; local rc=0; (cd "$w/repo" && "$@" > "$out/$c.raw" 2>&1) || rc=$?
  printf '%s: exit %s; lines holding the fake credential: %s\n' "$c" "$rc" "$(grep -cF -- "$fake" "$out/$c.raw")" >> "$out/summary.txt"
  sed -E "s#$fake#<FAKE>#g; s#$w#<W>#g; s#127\.0\.0\.1:[0-9]+#127.0.0.1:<port>#g; s/[0-9a-f]{40}/<sha>/g" "$out/$c.raw" | cut -c1-420 | sed 's/^/    | /' >> "$out/summary.txt"
  rm -f "$out/$c.raw"; }
: > "$out/summary.txt"
run H1-first-save-over-http env QA_LOGS_REMOTE="$url" "$S" "$w/logs" "evals/http/20261225T000001Z"
printf '#!/bin/sh\necho "error: cannot lock ref '"'"'refs/heads/qa-logs'"'"': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222" >&2\nexit 1\n' > "$w/root/r.git/hooks/pre-receive"; chmod 700 "$w/root/r.git/hooks/pre-receive"
run H2-race-every-push-over-http env QA_LOGS_REMOTE="$url" QA_LOGS_RACE_MS="1500 100 400" "$S" "$w/logs" "evals/http/20261225T000002Z"
rm -f "$w/root/r.git/hooks/pre-receive"
printf '#!/bin/sh\necho "error: denied by a policy of this remote" >&2\nexit 1\n' > "$w/root/r.git/hooks/pre-receive"; chmod 700 "$w/root/r.git/hooks/pre-receive"
run H3-not-a-race-over-http env QA_LOGS_REMOTE="$url" "$S" "$w/logs" "evals/http/20261225T000003Z"
run H4-closed-port env QA_LOGS_REMOTE="http://x-access-token:$fake@127.0.0.1:$closed/r.git" "$S" "$w/logs" "evals/http/20261225T000004Z"
kill "$srv" 2>/dev/null; wait "$srv" 2>/dev/null
rm -rf "$w"
