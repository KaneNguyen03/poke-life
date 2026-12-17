#!/usr/bin/env bash
set -u
clone=<scratch>/clone
out=<scratch>/out
mkdir -p "$out"
waitload() { while :; do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN{exit !(l <= 6)}' && break; sleep 20; done; echo "$l"; }
run() {
  local name="$1" l s e rc
  l=$(waitload); s=$(date +%s)
  (cd "$clone" && bash scripts/qa/qa.test.sh) > "$out/$name.txt" 2>&1; rc=$?
  e=$(date +%s)
  printf '%s exit %s, %s, %s s, 1-minute load at start %s, %s UTC\n' "$name" "$rc" "$(tail -1 "$out/$name.txt")" "$((e - s))" "$l" "$(date -u -d @"$s" +%H:%M:%S)" | tee -a "$out/summary.txt"
}
mutate() {
  python3 -c 'import sys; p,o,n=sys.argv[1:]; s=open(p).read(); assert s.count(o)==1, o; open(p,"w").write(s.replace(o,n))' "$clone/$1" "$2" "$3"
}
restore() { git -C "$clone" checkout -q -- scripts/qa; git -C "$clone" status -s scripts/qa; }
if [ "${1:-runs}" = runs ]; then
  for i in 1 2 3; do run "qa-$i"; done
else
  mutate scripts/qa/save-log.sh '  gitc+=("GH_CONFIG_DIR=${GH_CONFIG_DIR:-${XDG_CONFIG_HOME:-${HOME:-}/.config}/gh}")
' '' && run M11; restore
  mutate scripts/qa/save-log.sh 'for var in http_proxy https_proxy HTTPS_PROXY all_proxy ALL_PROXY no_proxy NO_PROXY GIT_SSL_CAINFO GIT_SSL_CAPATH; do' 'for var in; do' && run M15; restore
  mutate scripts/qa/save-log.sh 'if ! cmp -s <(expected_tree) <(tree_of "$(sed -n '"'"'1s/^tree //p'"'"' <<<"$body")"); then' 'if [ -n "$(comm -z -23 <(expected_tree) <(tree_of "$(sed -n '"'"'1s/^tree //p'"'"' <<<"$body")") | tr -d '"'"'\0'"'"')" ]; then' && run M16; restore
fi
