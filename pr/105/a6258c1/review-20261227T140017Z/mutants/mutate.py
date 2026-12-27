import subprocess, sys
root, name = sys.argv[1], sys.argv[2]
ar = root + "/scripts/qa/archive-review.sh"
t = sys.argv[3]
def sub(path, old, new):
    s = open(path, encoding="utf-8").read()
    assert s.count(old) == 1, (name, old, s.count(old))
    open(path, "w", encoding="utf-8").write(s.replace(old, new))
if name == "head":
    pass
elif name == "U1-zip-route-undone":
    # e3356420's archive-review.sh: the route this round replaced
    src = subprocess.run(["git", "-C", "<scratch>/clone", "show", "e33564202c36f9f32a1a628282c2a1fc6c442d44:scripts/qa/archive-review.sh"], capture_output=True, check=True).stdout
    open(ar, "wb").write(src)
elif name == "M11-stale-tip":
    sub(ar, """  local tip kept
  tip="$(gh api "repos/$repo/commits/qa-logs" --jq .sha 2>/dev/null)" &&""", """  local kept
  tip="${tip0:-$(gh api "repos/$repo/commits/qa-logs" --jq .sha 2>/dev/null)}" && tip0="$tip" &&""")
elif name == "M11-with-old-stub":
    sub(ar, """  local tip kept
  tip="$(gh api "repos/$repo/commits/qa-logs" --jq .sha 2>/dev/null)" &&""", """  local kept
  tip="${tip0:-$(gh api "repos/$repo/commits/qa-logs" --jq .sha 2>/dev/null)}" && tip0="$tip" &&""")
    # the stub as at e3356420: query dropped, no @ref, no .fail; fixtures keep their @ref names, so strip them
    sub(t, """  ref="$(printf '%s' "$path" | sed -n 's/.*[?&]ref=\\([^&]*\\).*/\\1/p')"
  [ -z "$ref" ] || f="$f@$ref"
""", """  [ -f "$f" ] || { g="$(ls "$f"@* 2>/dev/null | head -n 1)"; [ -z "$g" ] || f="$g"; }
""")
elif name == "M10-410-anywhere":
    sub(ar, """elif grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' "$scratch/err"; then""", """elif grep -q 'HTTP 410' "$scratch/err"; then""")
elif name == "M10b-no-bare-410":
    sub(ar, """elif grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' "$scratch/err"; then""", """elif grep -qxE 'gh: .* \\(HTTP 410\\)' "$scratch/err"; then""")
elif name == "X1-first-file-only":
    sub(ar, """            sys.stdout.buffer.write(b"==> " + i.filename.encode() + b" <==\\n" + data + (b"" if data.endswith(b"\\n") else b"\\n"))
""", """            sys.stdout.buffer.write(b"==> " + i.filename.encode() + b" <==\\n" + data + (b"" if data.endswith(b"\\n") else b"\\n"))
            break
""")
elif name == "X2-python-failure-is-empty-log":
    sub(ar, """' "$scratch/zip" > "$scratch/log" || { echo "archive-review: the log zip of run $run could not be read; nothing was saved" >&2; exit 1; }""",
        """' "$scratch/zip" > "$scratch/log" || : > "$scratch/log\"""")
elif name == "X3-sorted-not-zip-order":
    sub(ar, "    for i in z.infolist():", "    for i in sorted(z.infolist(), key=lambda i: i.filename):")
elif name == "X4-410-paren-anywhere":
    sub(ar, """elif grep -qxE 'gh: (.* \\(HTTP 410\\)|HTTP 410)' "$scratch/err"; then""", """elif grep -qE '\\(HTTP 410\\)|^gh: HTTP 410$' "$scratch/err"; then""")
elif name == "X5-zip-log-not-cleaned":
    sub(ar, """  tr -d '\\000' < "$scratch/log" | { iconv -c -f UTF-8 -t UTF-8 || true; } | mask_scope > "$out/run-$run.log\"""", """  cp "$scratch/log" "$out/run-$run.log\"""")
else:
    raise SystemExit("unknown " + name)
