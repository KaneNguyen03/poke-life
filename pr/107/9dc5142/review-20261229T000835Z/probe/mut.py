import sys, shutil, os, pathlib
S = "<scratch>"
orig = pathlib.Path(S, "var/orig/save-log.sh").read_text()
D = 'deadline=$(($(date +%s%3N) + race_limit)) lost=0\n'
CHK = '    if [ "$left" -le 0 ]; then\n'
M = {
 # author's eleven
 "A01-deadline-removed": [('    left=$((deadline - $(date +%s%3N)))\n    if [ "$left" -le 0 ]; then\n      echo "save-log: could not push in $((race_limit / 1000)) s (pushes lost to a race: $lost; retries that could not fetch qa-logs: $((attempt - 1 - lost))); nothing was saved, run the same save again" >&2\n      exit 1\n    fi\n', '    left=$((deadline - $(date +%s%3N)))\n')],
 "A02-deadline-halved": [(D, 'deadline=$(($(date +%s%3N) + race_limit / 2)) lost=0\n')],
 "A03-deadline-doubled": [(D, 'deadline=$(($(date +%s%3N) + race_limit * 2)) lost=0\n')],
 "A04-ignored-after-first-retry": [(CHK, '    if [ "$left" -le 0 ] && [ "$attempt" = 2 ]; then\n')],
 "A05-counted-again-each-try": [('    left=$((deadline - $(date +%s%3N)))\n', '    deadline=$(($(date +%s%3N) + race_limit)); left=$((deadline - $(date +%s%3N)))\n')],
 "A06-one-try": [(CHK, '    if true; then\n')],
 "A07-two-tries": [(CHK, '    if [ "$left" -le 0 ] || [ "$attempt" -gt 2 ]; then\n')],
 "A08-message-removed": [('      echo "save-log: could not push in $((race_limit / 1000)) s (pushes lost to a race: $lost; retries that could not fetch qa-logs: $((attempt - 1 - lost))); nothing was saved, run the same save again" >&2\n', '')],
 "A09-count-wrong": [('(pushes lost to a race: $lost;', '(pushes lost to a race: $attempt;')],
 "A10-words-changed": [('nothing was saved, run the same save again" >&2\n      exit 1', 'nothing saved, run the same save again" >&2\n      exit 1')],
 "A11-one-second-late": [(CHK, '    if [ "$left" -le -1000 ]; then\n')],
 "A12-no-cap-last-wait": [('    [ "$pause" -le "$left" ] || pause=$left\n', '')],
 "A13-lt-not-le": [(CHK, '    if [ "$left" -lt 0 ]; then\n')],
 # mine
 "Y01-deadline-from-script-start": [(D, 'lost=0\n'), ('scan_limit=120\n', 'scan_limit=120\ndeadline=$(($(date +%s%3N) + race_limit))\n')],
 "Y02-deadline-from-first-retry": [(D, 'deadline= lost=0\n'), ('    left=$((deadline - $(date +%s%3N)))\n', '    [ -n "$deadline" ] || deadline=$(($(date +%s%3N) + race_limit))\n    left=$((deadline - $(date +%s%3N)))\n')],
 "Y03-wait-not-made": [('    sleep "$pause"\n', '    : "$pause"\n')],
 "Y04-window-not-doubling": [('    window=$((window * 2 < window_max ? window * 2 : window_max))\n', '')],
 "Y05-retry-no-fetch": [('  if tgit fetch -q --depth 1 origin qa-logs 2>/dev/null; then\n    tgit checkout -q -B qa-logs FETCH_HEAD\n', '  if [ "$attempt" -gt 1 ]; then\n    :\n  elif tgit fetch -q --depth 1 origin qa-logs 2>/dev/null; then\n    tgit checkout -q -B qa-logs FETCH_HEAD\n')],
 "Y06-sleep-ms-as-seconds": [('    sleep "$pause"\n', '    sleep "$((${pause%%.*} * 1000 + 10#${pause#*.}))"\n')],
 "Y07-extra-real-wait": [('    sleep "$pause"\n', '    sleep "$pause"; /usr/bin/sleep 1\n')],
 "Y08-deadline-from-real-clock-epoch": [(D, 'deadline=$(( ${EPOCHREALTIME/./} / 1000 + race_limit)) lost=0\n'), ('    left=$((deadline - $(date +%s%3N)))\n', '    left=$((deadline - ${EPOCHREALTIME/./} / 1000))\n')],
 "Y09-window-starts-at-max": [('read -r race_limit window window_max <<<"$race"\n', 'read -r race_limit window window_max <<<"$race"; window=$window_max\n')],
 "Y10-pause-not-random": [('    pause=$((RANDOM * window / 32768))\n', '    pause=$((window / 2))\n')],
}
for name, edits in M.items():
    text = orig
    for a, b in edits:
        assert text.count(a) == 1, (name, a)
        text = text.replace(a, b)
    d = pathlib.Path(S, "var", name)
    if d.exists(): shutil.rmtree(d)
    shutil.copytree(pathlib.Path(S, "var/orig"), d)
    (d / "save-log.sh").write_text(text)
    os.chmod(d / "save-log.sh", 0o700)
print(len(M))
