import os, shutil, sys
base, dst, name = sys.argv[1:4]
S, L, R = "save-log.sh", "run-log.sh", "rebuild-run-logs.sh"
DRAW = 'pause=$((RANDOM * window / 32768))'
CAP = '    [ "$pause" -le "$left" ] || pause=$left\n'
SLEEP = '    sleep "$pause"\n'
RACE = "'fetch first|non-fast-forward|cannot lock ref'"
G = "if grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' \"$dir/err\"; then return 4; fi"
SAME = '{ [ ! -s "$at" ] || cmp -s "$at" "$stage/$rel"; }'
RESET = "  streak=0\n  if ! runs="
LISTFAIL = '    streak=$((streak + 1))\n    echo "$f: failed, the runs on'
F1, F2 = '[ "${#flagged[@]}" -gt 0 ]', '[ "${#flagged[@]}" = "$(grep -c \'^File:\' "$work/said")" ]'
FLAG = F1 + " && " + F2 + " || break"
def g(cmd): return G.replace("grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' \"$dir/err\"", cmd)
M = {
 # the reviews' own
 "X1": (S, CAP, ""),
 "X2": (S, RACE, "'fetch first|cannot lock ref'"),
 "range": (S, DRAW, "pause=$((RANDOM * window * 2 / 32768))"),
 "X4": (L, G, g("grep -qE '\\(HTTP 410\\)|^gh: HTTP 410$' \"$dir/err\"")),
 "m09": (S, 'if [ -n "$fill" ]; then tgit reset -q --hard; else rm -rf "${tmp:?}/$dest"; fi', 'rm -rf "${tmp:?}/$dest"'),
 "m13": (S, SAME, '[ ! -s "$at" ]'),
 "m16": (R, RESET, "  if ! runs="),
 "m17": (R, FLAG, F1 + " || break"),
 # mine: the range
 "r-one-ms-wider": (S, DRAW, "pause=$((RANDOM * window / 32768 + 1))"),
 "r-top-inclusive": (S, DRAW, "pause=$((RANDOM * (window + 1) / 32768))"),
 "r-next-window": (S, DRAW, "pause=$((RANDOM * (window * 2 < window_max ? window * 2 : window_max) / 32768))"),
 "r-window-before": (S, DRAW, "pause=$((RANDOM * ${before:-$window} / 32768)) before=$window"),
 "r-ignores-window-at-cap": (S, DRAW, "pause=$((RANDOM * (window < window_max ? window : window * 2) / 32768))"),
 "r-whole-window-at-cap": (S, DRAW, "pause=$((window < window_max ? RANDOM * window / 32768 : window))"),
 "r-first-window-only": (S, DRAW, "pause=$((RANDOM * 100 / 32768))"),
 # mine: the cap
 "c-one-ms-over": (S, CAP, CAP.replace("pause=$left", "pause=$((left + 1))")),
 "c-one-ms-under": (S, CAP, CAP.replace("pause=$left", "pause=$((left - 1))")),
 "c-first-wait-only": (S, CAP, CAP.replace('[ "$pause"', '[ "$attempt" -gt 2 ] || [ "$pause"')),
 "c-printed-uncapped": (S, CAP, "    whole=$pause\n" + CAP + "    slept=$pause pause=$whole\n"),
 "c-only-at-largest-window": (S, CAP, CAP.replace('[ "$pause"', '[ "$window" -lt "$window_max" ] || [ "$pause"')),
 # mine: the (HTTP 410) line
 "h-end-half-undone": (L, G, g("grep -qE '^gh: (.* )?\\(?HTTP 410\\)?( |$)' \"$dir/err\"")),
 "h-start-half-undone": (L, G, g("grep -qxE '.*gh: (.* \\(HTTP 410\\)|HTTP 410)' \"$dir/err\"")),
 "h-any-line-ends": (L, G, g("grep -qE '(\\(HTTP 410\\)|^gh: HTTP 410)$' \"$dir/err\"")),
 "h-last-line-ends": (L, G, g("tail -n 1 \"$dir/err\" | grep -qE '(\\(HTTP 410\\)|^gh: HTTP 410)$'")),
 "h-lines-joined": (L, G, g("tr '\\n' ' ' < \"$dir/err\" | sed 's/ $//' | grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)'")),
 "h-whole-last-line-only": (L, G, g("tail -n 1 \"$dir/err\" | grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)'")),
 "h-end-half-undone-2": (L, G, g("grep -qE '^gh: (.* \\(HTTP 410\\)|HTTP 410)( |$)' \"$dir/err\"")),
 "one-more-reading": (S, "    in_time\n    pause=", '    : "$(date +%s%3N)"\n    in_time\n    pause='),
 "w-silent-second-save": (R, FLAG, F1 + " || break"),
 "slept-one-ms-longer": (S, SLEEP, SLEEP.replace('"$pause"', '"${pause}9"')),
 "slept-twice-the-print": (S, SLEEP, SLEEP + SLEEP),
 "waits-outside-sleep": (S, SLEEP, SLEEP + "    /bin/sleep 0.2\n"),
 # mine: m13
 "s-same-bytes-need-no-newline": (S, SAME, '{ [ ! -s "$at" ] || [ "$(cat "$at")" = "$(cat "$stage/$rel")x" ]; }'),
 "s-refused-when-held-whole": (S, SAME, '{ [ ! -s "$at" ] || { [ -n "$(tail -c 1 "$at")" ] && cmp -s "$at" "$stage/$rel"; }; }'),
 "s-nothing-changed-exit-1": (S, 'echo "save-log: nothing changed in $dest"; exit 0', 'echo "save-log: nothing changed in $dest"; exit 1'),
 "s-size-only": (S, SAME, '{ [ ! -s "$at" ] || [ "$(stat -c %s "$at")" = "$(stat -c %s "$stage/$rel")" ]; }'),
 "s-first-line-only": (S, SAME, '{ [ ! -s "$at" ] || [ "$(head -n 1 "$at")" = "$(head -n 1 "$stage/$rel")" ]; }'),
 # mine: m16
 "k-list-lowers-by-one": (R, RESET, "  [ \"$streak\" = 0 ] || streak=$((streak - 1))\n  if ! runs="),
 "k-list-counts-as-failure": (R, RESET, "  streak=$((streak + 1))\n  if ! runs="),
 "k-reset-only-above-two": (R, RESET, "  [ \"$streak\" -le 2 ] || streak=0\n  if ! runs="),
 "k-reset-only-with-runs": (R, RESET, "  [ \"$(jq '.workflow_runs | length' \"$work/r/runs.json\")\" = 0 ] || streak=0\n  if ! runs="),
 "k-failed-list-resets": (R, LISTFAIL, LISTFAIL.replace("streak=$((streak + 1))", "streak=0")),
 # mine: m17
 "w-counts-rules-not-files": (R, FLAG, F1 + ' && [ "${#flagged[@]}" = "$(grep "^RuleID:" "$work/said" | sort -u | wc -l)" ] || break'),
 "w-record-not-counted": (R, FLAG, F1 + ' && [ "${#flagged[@]}" = "$(grep "^File:" "$work/said" | grep -vc rebuild-)" ] || break'),
 "w-half-is-enough": (R, FLAG, F1 + ' && [ $((${#flagged[@]} * 2)) -ge "$(grep -c "^File:" "$work/said")" ] || break'),
 "w-second-save-when-only-record": (R, FLAG, '{ [ "${#flagged[@]}" = 0 ] || ' + F2 + "; } || break"),
 # the author's three that pass
 "floor-10ms": (S, CAP, '    [ "$pause" -ge 10 ] || pause=10\n' + CAP),
 "m09-no-reset": (S, "then tgit reset -q --hard; else", "then :; else"),
 "m14": (R, '-- "$f/review.md" | tail -n 1)', '-- "$f/review.md" | head -n 1)'),
}
f, old, new = M[name]
shutil.copytree(base, dst)
p = os.path.join(dst, f); s = open(p).read()
assert s.count(old) == 1, (name, s.count(old))
s = s.replace(old, new)
if name == "c-printed-uncapped":
    assert s.count(SLEEP) == 1
    s = s.replace(SLEEP, '    sleep "$((slept / 1000)).$(printf \'%03d\' $((slept % 1000)))"\n')
if name == "w-silent-second-save":
    q = '      echo "  saving again without the logs the scan flagged"\n'
    assert s.count(q) == 1
    s = s.replace(q, "")
open(p, "w").write(s)
