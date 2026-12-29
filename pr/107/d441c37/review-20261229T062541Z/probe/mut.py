import shutil, os, pathlib
S = "<scratch>"
orig = pathlib.Path(S, "var/orig/save-log.sh").read_text()
D = 'deadline=$(($(date +%s%3N) + race_limit)) lost=0\n'
CHK = '    if [ "$left" -le 0 ]; then\n'
MSG = '      echo "save-log: could not push in $((race_limit / 1000)) s (pushes lost to a race: $lost; retries that could not fetch qa-logs: $((attempt - 1 - lost))); nothing was saved, run the same save again" >&2\n'
M = {
 "A01-deadline-removed": [('    left=$((deadline - $(date +%s%3N)))\n' + CHK + MSG + '      exit 1\n    fi\n', '    left=$((deadline - $(date +%s%3N)))\n')],
 "A02-deadline-halved": [(D, 'deadline=$(($(date +%s%3N) + race_limit / 2)) lost=0\n')],
 "A03-deadline-doubled": [(D, 'deadline=$(($(date +%s%3N) + race_limit * 2)) lost=0\n')],
 "A04-ignored-after-first-retry": [(CHK, '    if [ "$left" -le 0 ] && [ "$attempt" = 2 ]; then\n')],
 "A05-counted-again-each-try": [('    left=$((deadline - $(date +%s%3N)))\n', '    deadline=$(($(date +%s%3N) + race_limit)); left=$((deadline - $(date +%s%3N)))\n')],
 "A06-one-try": [(CHK, '    if true; then\n')],
 "A07-two-tries": [(CHK, '    if [ "$left" -le 0 ] || [ "$attempt" -gt 2 ]; then\n')],
 "A08-message-removed": [(MSG, '')],
 "A09-count-wrong": [('(pushes lost to a race: $lost;', '(pushes lost to a race: $attempt;')],
 "A10-words-changed": [('nothing was saved, run the same save again" >&2\n      exit 1', 'nothing saved, run the same save again" >&2\n      exit 1')],
 "A11-one-second-late": [(CHK, '    if [ "$left" -le -1000 ]; then\n')],
 "Y07-extra-real-wait": [('    sleep "$pause"\n', '    sleep "$pause"; /usr/bin/sleep 1\n')],
 "Y11-waits-5s-after-deadline": [('run the same save again" >&2\n      exit 1\n', 'run the same save again" >&2\n      sleep 5; exit 1\n')],
}
for name, edits in M.items():
    text = orig
    for a, b in edits:
        assert text.count(a) == 1, (name, a); text = text.replace(a, b)
    d = pathlib.Path(S, "var", name); shutil.rmtree(d, ignore_errors=True); shutil.copytree(pathlib.Path(S, "var/orig"), d)
    (d / "save-log.sh").write_text(text); os.chmod(d / "save-log.sh", 0o700)
print(len(M))
