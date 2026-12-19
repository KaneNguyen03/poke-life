#!/usr/bin/env bash
# servers.sh start api|web, stop api|web, status; each server runs in its own session, whose id is kept in run/<name>.sid
set -uo pipefail
C=<scratch>/clone
R=<scratch>/run
mkdir -p "$R"
cmd="$1"; which="${2:-}"
port() { (cd "$C" && npm run -s dev:env -- --get "$1"); }
members() { ps -eo pid=,sid= | awk -v s="$1" '$2==s {print $1}' | tr '\n' ' '; }
case "$cmd" in
  start)
    if [ "$which" = api ]; then w=@poke-life/api; p=$(port PORT); url="localhost:$p/api/v1/readyz"; else w=@poke-life/web; p=$(port POKE_WEB_PORT); url="localhost:$p/"; fi
    leaders() { for x in $(ps -eo pid=,sid= | awk '$1==$2{print $1}'); do [ "$(readlink /proc/$x/cwd 2>/dev/null)" = "$C" ] && echo "$x"; done | sort; }
    before=$(leaders)
    cd "$C" && setsid -f npm run dev -w "$w" </dev/null >"$R/$which.log" 2>&1
    s=""
    for i in $(seq 1 50); do
      s=$(comm -13 <(echo "$before") <(leaders) | head -1)
      [ -n "$s" ] && break; sleep 0.2
    done
    echo "$s" >"$R/$which.sid"
    for i in $(seq 1 120); do curl -sf "$url" >/dev/null && { echo "$which ready after ${i}s session $s"; exit 0; }; sleep 1; done
    echo "$which not ready"; tail -20 "$R/$which.log"; exit 1 ;;
  stop)
    s=$(cat "$R/$which.sid")
    pids=$(members "$s")
    echo "stopping $which session $s: $pids"
    for p in $pids; do kill "$p" 2>/dev/null; done
    sleep 2
    left=$(members "$s")
    [ -n "${left// /}" ] && { echo "still up: $left, SIGKILL each"; for p in $left; do kill -9 "$p" 2>/dev/null; done; }
    rm -f "$R/$which.sid"; echo "$which stopped" ;;
  status)
    for w in api web; do [ -f "$R/$w.sid" ] && echo "$w session $(cat $R/$w.sid): $(members $(cat $R/$w.sid))"; done ;;
esac
