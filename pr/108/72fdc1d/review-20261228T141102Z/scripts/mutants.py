import json, subprocess, sys
S = "<scratch>"
Q = S + "/mut/scripts/qa/"
M = [
 ("m01-404-as-expired", "run-log.sh", r"gh: (.* \(HTTP 410\)|HTTP 410)", r"gh: (.* \(HTTP 4[01]0\)|HTTP 4[01]0)"),
 ("m02-attempt2-ok", "rebuild-run-logs.sh", '[ "$attempt" -gt 1 ] && [ "$(date', '[ "$attempt" -gt 2 ] && [ "$(date'),
 ("m03-no-head-sha-check", "rebuild-run-logs.sh", 'if [ "$head" != "$sha" ] || [ "$status" != completed ]; then', 'if [ "$status" != completed ]; then'),
 ("m04-no-completed-check", "rebuild-run-logs.sh", 'if [ "$head" != "$sha" ] || [ "$status" != completed ]; then', 'if [ "$head" != "$sha" ]; then'),
 ("m05-page-1000", "rebuild-run-logs.sh", '.total_count <= 100 then', '.total_count <= 1000 then'),
 ("m06-floor-lt", "rebuild-run-logs.sh", 'while [ $((left - since)) -le "$floor" ]; do', 'while [ $((left - since)) -lt "$floor" ]; do'),
 ("m07-fill-symlink-ok", "save-log.sh", 'elif ! { [ -f "$at" ] && [ ! -L "$at" ] && {', 'elif ! { [ -f "$at" ] && {'),
 ("m08-fill-no-differs", "save-log.sh", '  why="$(differs)"\n', '  why=""\n'),
 ("m09-fill-race-rm", "save-log.sh", 'if [ -n "$fill" ]; then tgit reset -q --hard; else rm -rf', 'if false; then tgit reset -q --hard; else rm -rf'),
 ("m10-no-nul-strip", "run-log.sh", "keep_log() { tr -d '\\000' | ", "keep_log() { cat | "),
 ("m11-any-403-limited", "rebuild-run-logs.sh", "[ \"$status\" = 403 ] && { grep -qi 'rate limit' \"$work/h\" \"$work/r/err\" || [ \"$(hdr x-ratelimit-remaining)\" = 0 ]; }", '[ "$status" = 403 ]'),
 ("m12-rerun-compare-flipped", "rebuild-run-logs.sh", '+%s)" -gt "$saved_at" ]', '+%s)" -lt "$saved_at" ]'),
 ("m13-fill-same-bytes-refused", "save-log.sh", '{ [ ! -s "$at" ] || cmp -s "$at" "$stage/$rel"; }', '[ ! -s "$at" ]'),
 ("m14-saved-at-latest", "rebuild-run-logs.sh", '-- "$f/review.md" | tail -n 1)', '-- "$f/review.md" | head -n 1)'),
 ("m15-retry-after-ignored-on-429", "rebuild-run-logs.sh", '[ "$status" = 429 ] || {', '[ "$status" = 499 ] || {'),
 ("m16-streak-never-reset-by-list", "rebuild-run-logs.sh", '  streak=0\n  if ! runs=', '  if ! runs='),
 ("m17-withheld-any-file", "rebuild-run-logs.sh", '[ "${#flagged[@]}" -gt 0 ] && [ "${#flagged[@]}" = "$(grep -c \'^File:\' "$work/said")" ] || break', '[ "${#flagged[@]}" -gt 0 ] || break'),
 ("m18-record-not-scanned-name", "rebuild-run-logs.sh", '} > "$stage/$name.rebuild-$stamp.md"', '} > "$stage/$name.rebuild-$stamp.txt"'),
 ("m19-empties-any-size", "rebuild-run-logs.sh", "mapfile -t empties < <(sizes \"$f/\" | awk '$1 == \"0\" { print $2 }'", "mapfile -t empties < <(sizes \"$f/\" | awk '$1 < 30 { print $2 }'"),
]
only = sys.argv[1:]
for label, f, old, new in M:
    if only and label not in only: continue
    p = Q + f
    s = open(p).read()
    if s.count(old) != 1:
        print(f"{label}: pattern found {s.count(old)} times, skipped", flush=True)
        with open(S + "/logs/08-mutants.txt", "a") as o: o.write(f"{label}: NOT APPLIED (pattern count {s.count(old)})\n")
        continue
    open(p, "w").write(s.replace(old, new))
    subprocess.run(["bash", S + "/focus.sh", label])
    subprocess.run(["git", "-C", S + "/mut", "checkout", "--", "."], check=True)
