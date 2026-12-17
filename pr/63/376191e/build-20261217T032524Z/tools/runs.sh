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
  local file="$1" old="$2" new="$3"
  python3 -c 'import sys; p,o,n=sys.argv[1:]; s=open(p).read(); assert s.count(o)==1, o; open(p,"w").write(s.replace(o,n))' "$clone/$file" "$old" "$new"
}
restore() { git -C "$clone" checkout -q -- scripts/qa; git -C "$clone" status -s scripts/qa; }
mode="${1:-runs}"
if [ "$mode" = runs ]; then
  for i in 1 2 3 4 5; do run "qa-$i"; done
else
  mutate scripts/qa/save-log.sh '  [ "$(sed -nE '"'"'/^$/q; s/^(author|committer) (.*) [0-9]+ [-+][0-9]{4}$/\2/p'"'"' <<<"$body")" = "$ident" ] || echo "its author or committer"
' '' && run Q4; restore
  mutate scripts/qa/qa.test.sh '    for _ in range(1000):
' '    while True:
' && run Q6; restore
  mutate scripts/qa/qa.test.sh 'zlib.compress(prefix + b"ghp_" + os.urandom(18).hex().encode() + b" " +' 'zlib.compress(prefix + tok + b" " +' && run Q7; restore
  mutate scripts/qa/qa.test.sh '  timeout "$fx_limit" python3 -c '"'"'
' '  python3 -c '"'"'
' && run Q8; restore
fi
