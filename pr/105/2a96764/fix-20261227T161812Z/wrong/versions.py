import sys
root, name = sys.argv[1], sys.argv[2]
ar = root + "/scripts/qa/archive-review.sh"
def sub(old, new):
    s = open(ar, encoding="utf-8").read()
    assert s.count(old) == 1, (name, old)
    open(ar, "w", encoding="utf-8").write(s.replace(old, new))
if name == "X2-cut-zip-saved-empty":
    sub("""' "$scratch/zip" > "$scratch/log" || { echo "archive-review: the log zip of run $run could not be read; nothing was saved" >&2; exit 1; }""", """' "$scratch/zip" > "$scratch/log" || : > "$scratch/log\"""")
elif name == "X3-sorted-by-name":
    sub("    for i in z.infolist():", "    for i in sorted(z.infolist(), key=lambda i: i.filename):")
elif name == "U1-fix-undone":
    import subprocess
    old = subprocess.run(["git", "-C", root, "show", "e33564202:scripts/qa/archive-review.sh"], check=True, capture_output=True).stdout
    open(ar, "wb").write(old)
elif name == "M10-410-anywhere":
    sub("grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' \"$scratch/err\"", "grep -q 'HTTP 410' \"$scratch/err\"")
elif name == "M10b-no-bare-410":
    sub("grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)'", "grep -qxE 'gh: (.* \\(HTTP 410\\))'")
elif name == "M11-first-tip":
    sub("  local tip kept\n  tip=\"$(gh api \"repos/$repo/commits/qa-logs\" --jq .sha 2>/dev/null)\" &&", "  local kept\n  tip=\"${tip:-$(gh api \"repos/$repo/commits/qa-logs\" --jq .sha 2>/dev/null)}\" &&")
elif name == "X1-first-file-only":
    sub('(b"" if data.endswith(b"\\n") else b"\\n"))\n', '(b"" if data.endswith(b"\\n") else b"\\n"))\n            break\n')
elif name == "X5-no-strip-iconv-mask":
    sub("""  tr -d '\\000' < "$scratch/log" | { iconv -c -f UTF-8 -t UTF-8 || true; } | mask_scope > "$out/run-$run.log\"""", """  cp "$scratch/log" "$out/run-$run.log\"""")
else:
    raise SystemExit("unknown " + name)
