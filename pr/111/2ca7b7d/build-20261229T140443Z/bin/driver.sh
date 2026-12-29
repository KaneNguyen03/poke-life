#!/usr/bin/env bash
# driver.sh <label> <scripts/qa dir>   (REPO = a checkout with a GitHub origin)
# Runs that save-log.sh over mode x remote x path x QA_LOGS_RACE_MS against scratch bare remotes,
# on a stand-in clock, and writes one line per case: exit | last line | saved: lines | tries begun
# after the deadline | what qa-logs gained.
set -uo pipefail
label="$1"; here="$2"; L="$(cd "$(dirname "$0")/.." && pwd)"
w="$(mktemp -d "$L/drv.XXXXXX")"; trap 'rm -rf "$w"' EXIT
real="$(command -v git)"; g() { "$real" -c user.name=x -c user.email=x@invalid "$@"; }
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY QA_LOGS_RACE_MS
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
rev=review-20261201T000000Z; d=pr/1/aaaaaaa
g init -q -b qa-logs "$w/seed" && cd "$w/seed" && mkdir -p "$d/$rev" && echo hi > README.md && echo "page 1" > qa-log.md && echo r > "$d/$rev/review.md" && : > "$d/$rev/run-11.log" && : > "$d/$rev/run-12.log" && g add -A && g commit -qm seed && g clone -q --bare . "$w/seed.git"; cd "$L"
mkdir -p "$w/plain/e" "$w/fill/$rev" "$w/dir/empty" "$w/bin"; rmdir "$w/plain/e"
echo one > "$w/plain/a.txt"; echo two > "$w/plain/b.txt"; cp "$w/plain/"* "$w/dir/"; echo "page 2" > "$w/page.md"
echo log11 > "$w/fill/$rev/run-11.log"; echo log12 > "$w/fill/$rev/run-12.log"
cat > "$w/bin/date" <<X
#!/bin/sh
[ "\$*" = +%s%3N ] || exec /usr/bin/date "\$@"
tee -a "$w/reads" < "$w/now"; echo "\$((\$(cat "$w/now") + 1))" > "$w/now"
X
cat > "$w/bin/sleep" <<X
#!/bin/sh
echo "\$((\$(cat "$w/now") + \$(awk -v s="\$1" 'BEGIN { printf "%d", s * 1000 + 0.5 }')))" > "$w/now"
X
cat > "$w/bin/git" <<X
#!/bin/sh
real="$real"; w="$w"
at() { echo "\$1 \$((\$(cat "\$w/now") - \$(head -n 1 "\$w/reads")))" >> "\$w/tries"; }
case " \$* " in
  *" fetch -q --depth 1 "*) at fetch ;;
  *" push -q --no-verify origin "*)
    at push; n="\$(grep -c push "\$w/tries")"; remote="\$(cat "\$w/remote")"
    case "\$remote" in
      once) [ "\$n" -gt 1 ] || { sed -n 1p "$L/bin/github-refusals.txt" >&2; exit 1; } ;;
      forever) sed -n "\$((n % \$(grep -c '' "$L/bin/github-refusals.txt") + 1))p" "$L/bin/github-refusals.txt" >&2; exit 1 ;;
      whole | part | other | differs)
        if [ "\$n" = 1 ]; then
          export GIT_INDEX_FILE="\$w/index"; rm -f "\$w/index"
          add() { b="\$(echo "\$2" | "\$real" -C "$w/seed" hash-object --stdin)"; [ "\$2" = "" ] && b="\$("\$real" -C "$w/seed" hash-object --stdin < /dev/null)"; echo "\$2" | "\$real" -C "\$tree" hash-object -w --stdin > /dev/null; "\$real" -C "\$tree" update-index --add --cacheinfo "100644,\$b,\$1"; }
          tree="\$2"; base=HEAD; [ "\$remote" != other ] && [ "\$remote" != differs ] || base='HEAD^'
          "\$real" -C "\$2" read-tree "\$base"
          case "\$remote \$(cat "\$w/mode")" in
            "part plain" | "part dir") "\$real" -C "\$2" update-index --force-remove "$d/build-20261229T000000Z/b.txt" ;;
            "part fill") add "$d/$rev/run-12.log" "" ;;
            "differs plain" | "differs dir") add "$d/build-20261229T000000Z/a.txt" "other bytes" ;;
            "differs fill") add "$d/$rev/run-11.log" "other bytes" ;;
            "differs replace") add qa-log.md "other page" ;;
            other*) add evals/zz/20261229T000000Z/z.txt z ;;
          esac
          c="\$("\$real" -C "\$2" commit-tree "\$("\$real" -C "\$2" write-tree)" -p 'HEAD^' -m racer)"
          unset GIT_INDEX_FILE
          "\$real" -C "\$2" push -q origin "\$c:refs/heads/qa-logs"
        fi ;;
    esac ;;
esac
exec "\$real" "\$@"
X
chmod 700 "$w/bin/"*
one() { # mode remote path racevar
  local mode="$1" remote="$2" path="$3" rv="$4" src dest env=() lim=240000 rc out="$w/out"
  case "$mode" in plain) src="$w/plain" dest="$d/build-20261229T000000Z" ;; dir) src="$w/dir" dest="$d/build-20261229T000000Z" ;; replace) src="$w/page.md" dest=qa-log.md ;; fill) src="$w/fill" dest="$d" ;; esac
  [ "$path" = inside ] || dest=random/place
  [ "$mode" != replace ] || env+=("QA_LOGS_REPLACE=$dest"); [ "$mode" != fill ] || env+=("QA_LOGS_FILL=$dest")
  case "$rv" in unset) ;; good) env+=("QA_LOGS_RACE_MS=4000 100 400"); lim=4000 ;; two) env+=("QA_LOGS_RACE_MS=1 2") ;; ten) env+=("QA_LOGS_RACE_MS=1000000000 1 1") ;; word) env+=("QA_LOGS_RACE_MS=abc") ;; esac
  rm -rf "$w/r.git" "$w/tries" "$w/reads"; cp -R "$w/seed.git" "$w/r.git"; : > "$w/tries"; : > "$w/reads"
  echo "$mode" > "$w/mode"; echo "$remote" > "$w/remote"; /usr/bin/date +%s%3N > "$w/now"
  (ulimit -v 8388608; cd "$REPO" && env "${env[@]}" "PATH=$w/bin:$PATH" "QA_LOGS_REMOTE=$w/r.git" nice -n 10 timeout -k 5 600 "$here/save-log.sh" "$src" "$dest" "msg" > "$out" 2>&1); rc=$?
  printf '%s %s %s %s\t%s\t%s\tsaved:%s\tlate:%s\t%s\n' "$mode" "$remote" "$path" "$rv" "$rc" \
    "$(tail -n 1 "$out" | sed -E 's/[0-9a-f]{40}/<sha>/g; s/(race|qa-logs): [0-9]+/\1: N/g')" "$(grep -c '^saved:' "$out")" \
    "$(awk -v l="$lim" '$2 > l {n++} END {print n + 0}' "$w/tries")" \
    "$("$real" -C "$w/r.git" log --reverse --format=%s qa-logs | paste -sd ',')$("$real" -C "$w/r.git" diff --name-status HEAD~0 qa-logs >/dev/null 2>&1; "$real" -C "$w/r.git" diff-tree -r --abbrev=7 "$("$real" -C "$w/seed" rev-parse HEAD)" qa-logs | awk '{print " " $5 $6 "@" $4}' | tr -d '\n')" >> "$L/out/driver-$label.tsv"
}
: > "$L/out/driver-$label.tsv"
for mode in plain replace fill; do for remote in takes once forever whole part other; do
  if [ "$mode $remote" = "replace part" ]; then echo "replace part: cannot occur, a page is one file" >> "$L/out/driver-$label.tsv"; continue; fi
  for path in inside outside; do for rv in unset good two ten word; do one "$mode" "$remote" "$path" "$rv"; done; done
done; done
for mode in plain fill replace; do one "$mode" differs inside good; done
for remote in takes once whole part other; do one dir "$remote" inside good; done
echo "driver $label: $(grep -c '' "$L/out/driver-$label.tsv") lines done"
