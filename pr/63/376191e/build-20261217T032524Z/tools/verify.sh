#!/usr/bin/env bash
set -u
qa="${1:?qa dir}"
S=<scratch>
repo=<checkout>
w="$S/verify"; rm -rf "$w"; mkdir -p "$w/srv/cgi-bin" "$w/srv/repos"
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
mask() { sed -e "s#$S#<scratch>#g" -e 's#/tmp/[A-Za-z0-9._]*#<tmp>#g' -E -e 's/127\.0\.0\.1:[0-9]+/127.0.0.1:<port>/g' -e 's/ghp_[A-Za-z0-9]+/<fake token>/g' | sed 's/^/    | /'; }
n=0
dest() { n=$((n + 1)); printf 'pr/999/abcdef0/live-20261217T0200%02dZ' "$n"; }
mksrc() {
  local d="$1"; mkdir -p "$d"
  echo "a clean text log" > "$d/review.md"
  printf 'a CRLF log\r\nline 2\r\n' > "$d/crlf.txt"
  echo "an honest .log file" > "$d/run.log"
  base64 -d <<<'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' > "$d/shot.png"
}
check() {
  local label="$1" remote="$2" d="$3"; shift 3
  local dst rc=0 r
  n=$((n + 1)); dst="pr/999/abcdef0/live-20261217T0200$(printf %02d "$n")Z"
  (cd "$repo" && env QA_LOGS_REMOTE="$remote" "$@" "$qa/save-log.sh" "$d" "$dst") > "$w/out" 2>&1 || rc=$?
  r="$w/srv/repos/remote.git"; [ -d "$remote" ] && r="$remote"
  local same=()
  for f in review.md crlf.txt run.log; do
    if git -C "$r" show "qa-logs:$dst/$f" 2>/dev/null | cmp -s - "$d/$f"; then same+=("$f same"); else same+=("$f DIFFERS"); fi
  done
  local rec; rec="$(git -C "$r" show "qa-logs:$dst/not-kept.txt" 2>/dev/null | sed -E 's/sha256 [0-9a-f]+/sha256 <64 hex>/')"
  local png; png="$(git -C "$r" ls-tree --name-only "qa-logs:$dst" 2>/dev/null | grep -c '^shot.png$')"
  printf '== %s: exit %s; %s; shot.png committed: %s; not-kept.txt: %s\n' "$label" "$rc" "${same[*]}" "$png" "${rec:-none}"
  mask < "$w/out"
}

openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$w/key.pem" -out "$w/cert.pem" 2>/dev/null
git init -q --bare "$w/srv/repos/remote.git"
git config --file "$w/srv/repos/remote.git/config" http.receivepack true
printf '#!/bin/sh\nGIT_PROJECT_ROOT="%s" GIT_HTTP_EXPORT_ALL=1 exec "%s/git-http-backend"\n' "$w/srv/repos" "$(git --exec-path)" > "$w/srv/cgi-bin/git"; chmod 755 "$w/srv/cgi-bin/git"
port="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
python3 -I -c '
import http.server, os, ssl, sys, warnings
warnings.simplefilter("ignore")
root, port, cert, key = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
os.chdir(root)
class H(http.server.CGIHTTPRequestHandler):
    cgi_directories = ["/cgi-bin"]
    have_fork = False
    def log_message(self, *a): pass
    def finish(self):
        super().finish()
        try: self.connection.unwrap()
        except Exception: pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), H)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(cert, key)
srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
srv.serve_forever()
' "$w/srv" "$port" "$w/cert.pem" "$w/key.pem" > /dev/null 2>&1 &
server=$!
sleep 2
url="https://127.0.0.1:$port/cgi-bin/git/remote.git"
mksrc "$w/src"
printf '[core]\n\tautocrlf = true\n\texcludesFile = %s\n[http]\n\tsslCAInfo = %s\n' "$w/ignore" "$w/cert.pem" > "$w/gitconfig"; printf '*.log\n' > "$w/ignore"

echo "# Over HTTPS (the real remote's transport), git's http-backend on this host's loopback, a self-signed certificate"
check "HTTPS, the certificate given through GIT_SSL_CAINFO" "$url" "$w/src" GIT_SSL_CAINFO="$w/cert.pem"
check "HTTPS, the certificate given only in git's global configuration (http.sslCAInfo): not read, so refused by TLS" "$url" "$w/src" GIT_CONFIG_GLOBAL="$w/gitconfig"
check "HTTPS, GIT_SSL_CAINFO and a caller's environment that carries core.autocrlf and an ignore rule" "$url" "$w/src" GIT_SSL_CAINFO="$w/cert.pem" GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=true GIT_CONFIG_KEY_1=core.excludesFile GIT_CONFIG_VALUE_1="$w/ignore"
check "HTTPS, GIT_SSL_NO_VERIFY=1 and no certificate: not passed, so refused by TLS" "$url" "$w/src" GIT_SSL_NO_VERIFY=1
deadport="$(python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
check "HTTPS through https_proxy at a closed port: carried, so git tries the proxy and fails" "$url" "$w/src" GIT_SSL_CAINFO="$w/cert.pem" https_proxy="http://127.0.0.1:$deadport"
check "HTTPS through that https_proxy with no_proxy=127.0.0.1: both carried, so the save goes direct" "$url" "$w/src" GIT_SSL_CAINFO="$w/cert.pem" https_proxy="http://127.0.0.1:$deadport" no_proxy=127.0.0.1

echo; echo "# A local throwaway remote"
git init -q --bare "$w/local.git"
check "local, no configuration" "$w/local.git" "$w/src"
check "local, a global configuration file with core.autocrlf and an ignore rule" "$w/local.git" "$w/src" GIT_CONFIG_GLOBAL="$w/gitconfig"
check "local, GIT_CONFIG_PARAMETERS with core.autocrlf" "$w/local.git" "$w/src" "GIT_CONFIG_PARAMETERS='core.autocrlf'='true'"

echo; echo "# Two saves at once to one throwaway remote, five rounds"
git init -q --bare "$w/race.git"
mkdir -p "$w/race-src"; echo "a race log" > "$w/race-src/a.txt"
for round in 1 2 3 4 5; do
  a="evals/race-check/20261217T02${round}000Z-a"; b="evals/race-check/20261217T02${round}000Z-b"
  (cd "$repo" && QA_LOGS_REMOTE="$w/race.git" "$qa/save-log.sh" "$w/race-src" "$a" > "$w/raceA" 2>&1; echo $? > "$w/raceA.rc") & pa=$!
  (cd "$repo" && QA_LOGS_REMOTE="$w/race.git" "$qa/save-log.sh" "$w/race-src" "$b" > "$w/raceB" 2>&1; echo $? > "$w/raceB.rc") & pb=$!
  wait "$pa" "$pb"
  both="$(git -C "$w/race.git" ls-tree --name-only "qa-logs:evals/race-check" | grep -cE "20261217T02${round}000Z-[ab]$")"
  printf 'round %s: exits %s and %s; both folders on qa-logs: %s; retries %s; failure lines %s\n' "$round" "$(cat "$w/raceA.rc")" "$(cat "$w/raceB.rc")" "$both" "$(cat "$w/raceA" "$w/raceB" | grep -c 'push rejected')" "$(cat "$w/raceA" "$w/raceB" | grep -c 'does not hold\|giving up\|could not push')"
done

echo; echo "# The credential for the real push outside GitHub Actions, through the script's own environment (credential fill only; nothing is pushed)"
mkdir -p "$w/qa-cred" && cp -R "$qa/." "$w/qa-cred/"
sed -n '1,/^\[ -z "\$helper" \] || tgit config credential.helper "\$helper"$/p' "$qa/save-log.sh" > "$w/qa-cred/save-log.sh"
printf '%s\n' 'printf "protocol=https\nhost=github.com\n\n" | tgit credential fill | sed -E "s/^password=.+/password=<present>/; s/^username=.+/username=<present>/"' 'echo "helper: $(tgit config credential.helper)"' >> "$w/qa-cred/save-log.sh"
(cd "$repo" && env -u QA_LOGS_REMOTE -u GITHUB_ACTIONS bash "$w/qa-cred/save-log.sh" "$w/src" "$(dest)" 2>&1) | mask

kill "$server"; wait "$server" 2>/dev/null
echo; echo "server stopped (pid $server)"
