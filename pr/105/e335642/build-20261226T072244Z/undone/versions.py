import sys
root, name = sys.argv[1], sys.argv[2]
ar, ap = root + "/scripts/qa/archive-review.sh", root + "/scripts/qa/archive-pr.sh"
def sub(path, old, new, nth=1):
    s = open(path, encoding="utf-8").read()
    assert s.count(old) >= nth, (name, old)
    i = -1
    for _ in range(nth):
        i = s.index(old, i + 1)
    s = s[:i] + new + s[i + len(old):]
    open(path, "w", encoding="utf-8").write(s)
if name == "M1-pr-guard":
    sub(ap, """if [ "$code" -eq 0 ] && grep -E '^(saved|url):' "$log"; then saved=$((saved + 1)); continue; fi""", """if [ "$code" -eq 0 ]; then grep -E '^(saved|url):' "$log"; saved=$((saved + 1)); continue; fi""")
elif name == "M2a-no-recheck":
    sub(ar, "  rc=0; archived || rc=$?\n", "", 1)
elif name == "M2b-trust-exit0":
    sub(ar, """if [ "$code" = 0 ] && grep -q '^saved:' "$scratch/said"; then exit 0; fi""", """if [ "$code" = 0 ]; then exit 0; fi""")
elif name == "M3-list-failure-ignored":
    sub(ar, """{ echo "archive-review: the runs on ${sha:0:7} could not be listed; nothing was saved" >&2; exit 1; }""", "true")
elif name == "M4-no-limit":
    sub(ar, " --limit 1000", "")
elif name == "M5-no-1000-guard":
    sub(ar, """[ "$(wc -w <<<"$runs")" -lt 1000 ] || { echo "archive-review: ${sha:0:7} has 1000 runs or more, more than one list holds; nothing was saved" >&2; exit 1; }\n""", "")
elif name == "M6a-410-not-expired":
    sub(ar, "grep -q '^failed to get run log: HTTP 410' \"$scratch/err\" ||", "false ||")
elif name == "M6b-every-failure-expired":
    sub(ar, "grep -q '^failed to get run log: HTTP 410' \"$scratch/err\" ||", "true ||")
else:
    raise SystemExit("unknown " + name)
