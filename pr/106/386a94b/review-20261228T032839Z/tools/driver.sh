#!/usr/bin/env bash
set -u
S=<scratch>
T=$S/tools
Q="$1"
OUT=$S/logs/runs
TSV=$S/logs/runs.tsv
mkdir -p "$OUT" "$S/rt"
echo $$ > "$T/driver.pid"
gate() {
  local w=0 l
  while :; do
    l=$(cut -d' ' -f1 /proc/loadavg)
    awk -v l="$l" 'BEGIN { exit !(l <= 10) }' && break
    [ "$w" -ge 360 ] && break
    sleep 15; w=$((w + 15))
  done
  G_LOAD=$l; G_WAIT=$w
}
mtime() { if [ -e "$1" ]; then date -r "$1" +%s.%N; else echo -; fi; }
sub() { if [ "$1" = - ] || [ "$2" = - ]; then echo -; else awk -v a="$1" -v b="$2" 'BEGIN { printf "%.3f", a - b }'; fi; }
exec 3< "$Q"
while IFS=$'\t' read -r label kind tree mutant standin <&3; do
  { [ -z "$label" ] || [ "${label:0:1}" = "#" ]; } && continue
  [ -e "$T/stop" ] && { printf 'stopped before %s\n' "$label" >> "$TSV"; break; }
  if [ -n "${DEADLINE:-}" ] && [ "$(date +%s)" -ge "$DEADLINE" ]; then printf 'deadline before %s\n' "$label" >> "$TSV"; break; fi
  if [ -n "${SKIPGATE:-}" ]; then G_LOAD=$(cut -d' ' -f1 /proc/loadavg); G_WAIT=0; else gate; fi
  start_utc=$(date -u +%FT%TZ); t0=$(date +%s.%N)
  o="$OUT/$label.out"
  { printf 'label=%s kind=%s tree=%s mutant=%s standin=%s\n' "$label" "$kind" "${tree#$S/}" "$mutant" "$standin"
    printf 'gate load=%s waited=%ss at %s\n' "$G_LOAD" "$G_WAIT" "$start_utc"; } > "$o"
  if [ "$kind" = qa ]; then
    ( cd "$tree" && nice -n 10 timeout -k 5 3600 bash scripts/qa/qa.test.sh ) >> "$o" 2>&1 < /dev/null
    rc=$?; t1=$(date +%s.%N)
    count=$(grep -E '^qa scripts self-test: ' "$o" | tail -1)
    fails=$(grep -E '^FAIL ' "$o" | head -5 | tr '\n' '|')
    printf '%s\tqa\tload=%s\twaited=%ss\t%s\t%ss\trc=%s\t%s\t%s\n' "$label" "$G_LOAD" "$G_WAIT" "$start_utc" "$(sub "$t1" "$t0")" "$rc" "$count" "$fails" >> "$TSV"
    continue
  fi
  rt=$(mktemp -d "$S/rt/$label.XXXXXX")
  if [ "$mutant" != - ]; then
    if ! python3 -I "$T/mutate.py" "$tree" "$mutant" >> "$o" 2>&1; then
      printf '%s\t%s\tSTALE\n' "$label" "$mutant" >> "$TSV"; git -C "$tree" checkout -q -- .; rm -rf -- "$rt"; continue
    fi
    git -C "$tree" diff >> "$o"
  fi
  envs=(TMPDIR="$rt" KEEP_SCRATCH=1 STANDIN_LOG="$rt/git.log")
  [ "$standin" != - ] && envs+=(PATH="$T/standin:$PATH" STANDIN_DELAY="$standin")
  ( ulimit -v 4194304; cd "$tree" && env "${envs[@]}" nice -n 10 timeout -k 5 600 node evals/review/run-case.test.mjs ) >> "$o" 2>&1 < /dev/null
  rc=$?; t1=$(date +%s.%N)
  if [ "$mutant" != - ]; then git -C "$tree" checkout -q -- .; fi
  dirty=$(git -C "$tree" status --porcelain | wc -l)
  scr=$(grep -m1 "^$rt/run-case-test-" "$o" || true)
  m=signal-mark; [ -n "$scr" ] && [ -e "$scr/slow-mark.started" -o -e "$scr/slow-mark" ] && m=slow-mark
  st=-; en=-; [ -n "$scr" ] && { st=$(mtime "$scr/$m.started"); en=$(mtime "$scr/$m"); }
  s1=-; nx=-
  if [ -s "$rt/git.log" ]; then
    s1=$(awk '$2 ~ /^(signal|slow)/ { print $1; exit }' "$rt/git.log")
    last=$(awk '$2 ~ /^(signal|slow)/ { t = $1 } END { print t }' "$rt/git.log")
    nx=$(awk -v l="$last" '$1 > l && $2 !~ /^(signal|slow)/ { print $1; exit }' "$rt/git.log")
    [ -n "$s1" ] || s1=-; [ -n "$nx" ] || nx=-
  fi
  left=$(find "$rt" -mindepth 1 -maxdepth 1 -type d ! -name 'run-case-test-*' | wc -l)
  tok=$(grep -rlF 'made-up-token-0123456789abcdef' "$rt" --exclude-dir='run-case-test-*' 2>/dev/null | wc -l)
  last_line=$(grep -E '^run-case: [0-9]+/[0-9]+ passed' "$o" | tail -1)
  fails=$(awk '/^FAIL /{f=1; print; next} f && /^     /{print; next} {f=0}' "$o" | grep -F -A2 'FAIL S1: a signal' | head -3 | sed 's/^ *//' | tr '\n' ' ')
  other=$(grep -E '^FAIL ' "$o" | grep -vF 'FAIL S1: a signal' | tr '\n' ' ')
  if [ "$standin" != - ]; then
    timing="s1spawn~+$(sub "$s1" "$t0") start-mark=+$(sub "$st" "$s1")(from s1 spawn) end-mark=+$(sub "$en" "$st") next-case-git=+$(sub "$nx" "$en") s1-total<=$(sub "$nx" "$s1")"
  else
    timing="start-mark=+$(sub "$st" "$t0")(from file start) end-mark=+$(sub "$en" "$st") end-from-file-start=+$(sub "$en" "$t0")"
  fi
  printf '%s\t%s\tload=%s\twaited=%ss\t%s\t%ss\trc=%s\t%s\t%s\ttmp-left=%s tmp-files-with-token=%s dirty=%s\t%s\t%s\n' \
    "$label" "${mutant}" "$G_LOAD" "$G_WAIT" "$start_utc" "$(sub "$t1" "$t0")" "$rc" "$last_line" "$timing" "$left" "$tok" "$dirty" "$fails" "$other" >> "$TSV"
  [ -s "$rt/git.log" ] && cp "$rt/git.log" "$OUT/$label.git.log"
  rm -rf -- "$rt"
done
printf 'queue done %s\n' "$(date -u +%FT%TZ)" >> "$TSV"
rm -f "$T/driver.pid"
