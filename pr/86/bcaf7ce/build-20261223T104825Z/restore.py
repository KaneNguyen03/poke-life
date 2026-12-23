import re, sys, pathlib
src, root = sys.argv[1:]
vals = re.findall(r"^  JWT_SECRET: '([^']+)',$", open(src).read(), re.M)
assert len(vals) == 1, len(vals)
v = vals[0]
mark = "<held back: the JWT_SECRET test fixture of apps/api/src/modules/config/config.test.ts>"
for p in pathlib.Path(root).glob("*/transcript.jsonl"):
    t = p.read_text()
    n = t.count(mark)
    p.write_text(t.replace(mark, v))
    print(p.parent.name, "restored", n, "now holds", p.read_text().count(v), "len", len(v))
