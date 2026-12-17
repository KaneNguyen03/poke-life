#!/usr/bin/env bash
# Live scenario: real-shaped saves over HTTPS to a throwaway remote (git http-backend on loopback,
# self-signed certificate for 127.0.0.1). The port is masked in the saved log.
set -uo pipefail
. <scratch>/work/lib.sh
S="$P/https"; rm -rf "$S"; mkdir -p "$S/root"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$S/key.pem" -out "$S/cert.pem" 2>/dev/null
python3 -I "$W/https_git.py" "$S/root" "$S/cert.pem" "$S/key.pem" "$S/port" "$S/failflag" > "$S/server.log" 2>&1 &
srv=$!
echo "$srv" > "$S/server.pid"
for _ in $(seq 50); do [ -s "$S/port" ] && break; sleep 0.1; done
port="$(cat "$S/port")"
OUT="$P/https.txt"; : > "$OUT"
log() { printf '%s\n' "$*" | mask | tee -a "$OUT"; }
mkrepo() { rm -rf "$S/root/$1.git"; git init -q --bare "$S/root/$1.git"; git config --file "$S/root/$1.git/config" http.receivepack true; printf 'https://127.0.0.1:%s/%s.git' "$port" "$1"; }
h5="$P/h5/thirty"; one="$P/h5/one"; mkdir -p "$h5" "$one"; for i in $(seq -w 1 30); do printf "file %s\r\nline\n" "$i" > "$h5/f$i.log"; done; printf "a text log\n" > "$one/text.txt"; printf "a CRLF log\r\n" > "$one/crlf.txt"; printf "a .log file\n" > "$one/server.log"
mkdir -p "$P/tok1" && printf 'curl -H "Authorization: token %s" https://api.github.com\n' "$(fake_token)" > "$P/tok1/run.log"
for which in prev head; do
  u="$(mkrepo live-$which)"; seedremote "$S/root/live-$which.git"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000001Z "GIT_SSL_CAINFO=$S/cert.pem")"
  log "L1 [$which] honest folder (text, CRLF, .log, run log, HAR, junit, png) over HTTPS, CA via GIT_SSL_CAINFO: exit $rc; $(same_tree "$S/root/live-$which.git" "$one" pr/9/abcdef0/live-20261217T000001Z) files differ (shot.png is left out by design); output: $(tr '\n' ' ' < "$P/out")"
  before="$(git -C "$S/root/live-$which.git" rev-parse qa-logs)"
  rc="$(run_save $which "$u" "$P/tok1" pr/9/abcdef0/live-20261217T000002Z "GIT_SSL_CAINFO=$S/cert.pem")"
  log "L2 [$which] a log holding a fake token, over HTTPS: exit $rc; remote tip unchanged: $([ "$before" = "$(git -C "$S/root/live-$which.git" rev-parse qa-logs)" ] && echo yes || echo no); fake-token objects on the remote: $(held_by "$S/root/live-$which.git"); output: $(tr '\n' ' ' < "$P/out")"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000003Z GIT_SSL_NO_VERIFY=1)"
  log "L3 [$which] GIT_SSL_NO_VERIFY=1 and no CA: exit $rc; $(grep -c 'push rejected' "$P/out") push-rejected lines"
  printf '[http]\n\tsslCAInfo = %s\n' "$S/cert.pem" > "$S/gc-ca"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000004Z "GIT_CONFIG_GLOBAL=$S/gc-ca")"
  log "L4 [$which] CA only in a global file's http.sslCAInfo: exit $rc"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000005Z "GIT_SSL_CAINFO=$S/cert.pem" https_proxy=http://127.0.0.1:9)"
  log "L5 [$which] https_proxy at a closed port: exit $rc"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000006Z "GIT_SSL_CAINFO=$S/cert.pem" https_proxy=http://127.0.0.1:9 no_proxy=127.0.0.1)"
  log "L6 [$which] the same with no_proxy=127.0.0.1: exit $rc"
  touch "$S/failflag"; rm -f "$S/failflag.armed"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000007Z "GIT_SSL_CAINFO=$S/cert.pem")"
  log "L7 [$which] the push lands, then the server answers 503 to every fetch: exit $rc; folder on the remote: $(git -C "$S/root/live-$which.git" cat-file -e qa-logs:pr/9/abcdef0/live-20261217T000007Z 2>/dev/null && echo yes || echo no); output: $(tr '\n' ' ' < "$P/out")"
  rm -f "$S/failflag" "$S/failflag.armed"
  rc="$(run_save $which "$u" "$one" pr/9/abcdef0/live-20261217T000007Z "GIT_SSL_CAINFO=$S/cert.pem")"
  log "L7 [$which] the caller retries the same save: exit $rc; output: $(tr '\n' ' ' < "$P/out")"
done
log ""
log "## cost: a 30-file save, three times each, alternating, over HTTPS (loopback) and to a file remote; seconds"
for rep in 1 2 3; do
  for which in prev head; do
    u="$(mkrepo t-$which-$rep)"; seedremote "$S/root/t-$which-$rep.git"
    s=$(date +%s.%N); rc="$(run_save $which "$u" "$h5" pr/9/abcdef0/live-20261217T00010${rep}Z "GIT_SSL_CAINFO=$S/cert.pem")"; e=$(date +%s.%N)
    r="$(newremote tf-$which-$rep)"; seedremote "$r"
    s2=$(date +%s.%N); rc2="$(run_save $which "$r" "$h5" pr/9/abcdef0/live-20261217T00020${rep}Z)"; e2=$(date +%s.%N)
    log "T [$which] rep $rep: https exit $rc $(awk -v a="$s" -v b="$e" "BEGIN{printf \"%.2f\", b-a}") s; file exit $rc2 $(awk -v a="$s2" -v b="$e2" "BEGIN{printf \"%.2f\", b-a}") s; load $(cut -d' ' -f1 /proc/loadavg)"
  done
done
kill "$srv"; wait "$srv" 2>/dev/null
echo "server $srv stopped"
