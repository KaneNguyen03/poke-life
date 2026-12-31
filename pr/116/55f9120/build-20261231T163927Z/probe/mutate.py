import shutil, sys, os
base, dst, name = sys.argv[1:4]
CAP = '    [ "$pause" -le "$left" ] || pause=$left\n'
DRAW = 'pause=$((RANDOM * window / 32768))'
RACE = "'fetch first|non-fast-forward|cannot lock ref'"
G410 = "grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)'"
FLAG = '[ "${#flagged[@]}" -gt 0 ] && [ "${#flagged[@]}" = "$(grep -c \'^File:\' "$work/said")" ] || break'
M = {
 "X1-no-cap": ("save-log.sh", CAP, ""),
 "cap-twice-left": ("save-log.sh", CAP, CAP.replace("pause=$left", "pause=$((left * 2))")),
 "cap-half-left": ("save-log.sh", CAP, CAP.replace("pause=$left", "pause=$((left / 2))")),
 "cap-at-limit": ("save-log.sh", CAP, CAP.replace("$left", "$race_limit")),
 "X2-no-nonff": ("save-log.sh", RACE, "'fetch first|cannot lock ref'"),
 "race-nonff-misspelt": ("save-log.sh", RACE, "'fetch first|non-fast-forwards|cannot lock ref'"),
 "race-nonff-line-start": ("save-log.sh", RACE, "'fetch first|^non-fast-forward|cannot lock ref'"),
 "no-fetch-first": ("save-log.sh", RACE, "'non-fast-forward|cannot lock ref'"),
 "D2-twice-window": ("save-log.sh", DRAW, 'pause=$((RANDOM * window * 2 / 32768))'),
 "draw-upper-half": ("save-log.sh", DRAW, 'pause=$((window / 2 + RANDOM * window / 65536))'),
 "draw-lower-half": ("save-log.sh", DRAW, 'pause=$((RANDOM * window / 65536))'),
 "draw-one-percent-over": ("save-log.sh", DRAW, 'pause=$((RANDOM * window * 101 / 3276800))'),
 "draw-modulo": ("save-log.sh", DRAW, 'pause=$((RANDOM % window))'),
 "X4-paren-anywhere": ("run-log.sh", G410, "grep -qE '\\(HTTP 410\\)|^gh: HTTP 410$'"),
 "410-open-end": ("run-log.sh", G410, "grep -qE '^gh: (.* \\(HTTP 410\\)|HTTP 410)'"),
 "410-open-start": ("run-log.sh", G410, "grep -qE 'gh: (.* \\(HTTP 410\\)|HTTP 410)$'"),
 "m09": ("save-log.sh", 'if [ -n "$fill" ]; then tgit reset -q --hard; else rm -rf', "if false; then tgit reset -q --hard; else rm -rf"),
 "m09-no-reset": ("save-log.sh", 'then tgit reset -q --hard; else', "then :; else"),
 "m09-soft": ("save-log.sh", 'then tgit reset -q --hard; else', "then tgit reset -q --soft HEAD; rm -rf \"${tmp:?}/$dest\"; else"),
 "m13": ("save-log.sh", '{ [ ! -s "$at" ] || cmp -s "$at" "$stage/$rel"; }', '[ ! -s "$at" ]'),
 "m13-same-size-refused": ("save-log.sh", '|| cmp -s "$at" "$stage/$rel"; }; }; then', '|| { cmp -s "$at" "$stage/$rel" && [ "$(stat -c %s "$at")" != "$(stat -c %s "$stage/$rel")" ]; }; }; }; then'),
 "m13-nothing-changed-is-an-error": ("save-log.sh", "  if tgit diff --cached --quiet; then", '  if [ -z "$fill" ] && tgit diff --cached --quiet; then'),
 "m14": ("rebuild-run-logs.sh", '-- "$f/review.md" | tail -n 1)', '-- "$f/review.md" | head -n 1)'),
 "m16": ("rebuild-run-logs.sh", "  streak=0\n  if ! runs=", "  if ! runs="),
 "m16-stop-at-two": ("rebuild-run-logs.sh", '    if [ "$streak" -ge 3 ]; then echo "rebuild-run-logs: three requests in a row failed; stopping" >&2; stop=1; break; fi', '    if [ "$streak" -ge 2 ]; then echo "rebuild-run-logs: three requests in a row failed; stopping" >&2; stop=1; break; fi'),
 "m16-reset-to-one": ("rebuild-run-logs.sh", "  streak=0\n  if ! runs=", "  streak=1\n  if ! runs="),
 "cap-printed-not-slept": ("save-log.sh", '    sleep "$pause"\n    in_time\n', '    sleep "$([ "$left" -gt 300 ] && echo "$pause" || echo 0.400)"\n    in_time\n'),
 "draw-floor-10ms": ("save-log.sh", CAP, '    [ "$pause" -ge 10 ] || pause=10\n' + CAP),
 "race-nonff-only": ("save-log.sh", RACE, "'fetch first|\\(non-fast-forward\\) error|cannot lock ref'"),
 "m17": ("rebuild-run-logs.sh", FLAG, '[ "${#flagged[@]}" -gt 0 ] || break'),
 "m17-ge": ("rebuild-run-logs.sh", FLAG, FLAG.replace('" = "$(grep', '" -le "$(grep')),
 "m17-count-ruleid-lines": ("rebuild-run-logs.sh", FLAG, FLAG.replace("'^File:'", "'^File:.*run-'")),
}
if name == "list": print("\n".join(M)); sys.exit()
f, old, new = M[name]
shutil.copytree(base, dst)
p = os.path.join(dst, f); s = open(p).read()
assert s.count(old) == 1, (name, s.count(old))
open(p, "w").write(s.replace(old, new))
