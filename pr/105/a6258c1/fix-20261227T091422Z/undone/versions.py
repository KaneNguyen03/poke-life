import sys
root, name = sys.argv[1], sys.argv[2]
ar, qt = root + "/scripts/qa/archive-review.sh", root + "/scripts/qa/qa.test.sh"
def sub(path, old, new):
    s = open(path, encoding="utf-8").read()
    assert s.count(old) == 1, (name, old)
    open(path, "w", encoding="utf-8").write(s.replace(old, new))
if name == "M10-410-anywhere":
    sub(ar, "grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' \"$scratch/err\"", "grep -q 'HTTP 410' \"$scratch/err\"")
elif name == "M10b-no-bare-410":
    sub(ar, "grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)'", "grep -qxE 'gh: (.* \\(HTTP 410\\))'")
elif name in ("M11-first-tip", "M11-first-tip-old-stub"):
    sub(ar, "  local tip kept\n  tip=\"$(gh api \"repos/$repo/commits/qa-logs\" --jq .sha 2>/dev/null)\" &&", "  local kept\n  tip=\"${tip:-$(gh api \"repos/$repo/commits/qa-logs\" --jq .sha 2>/dev/null)}\" &&")
    if name.endswith("old-stub"):
        sub(qt, "  [ -z \"$ref\" ] || f=\"$f@$ref\"\n", "")
        sub(qt, "> \"${A}_contents_${d11//\\//_}_review.md@$tip11\"", "> \"${A}_contents_${d11//\\//_}_review.md\"")
        sub(qt, "_contents_$(printf '%s' \"$dest\" | tr / _)_review.md@$racer\"", "_contents_$(printf '%s' \"$dest\" | tr / _)_review.md\"")
else:
    raise SystemExit("unknown " + name)
