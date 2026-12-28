import re, sys

rows = [l.rstrip("\n").split("\t") for l in open(sys.argv[1]) if "\t" in l]


def num(pat, s):
    m = re.search(pat, s)
    return float(m.group(1)) if m and m.group(1) not in ("-", "") else None


def group(prefix):
    out = []
    for r in rows:
        if re.match(prefix, r[0]):
            out.append(r)
    return out


def rng(v):
    v = [x for x in v if x is not None]
    return f"{min(v):.1f}-{max(v):.1f}" if v else "-"


for name, pat in [("quiet", r"^Q\d"), ("old", r"^O\d"), ("standin", r"^S\d"), ("heavy", r"^H\d"), ("busy", r"^B\d")]:
    g = group(pat)
    if not g:
        continue
    loads = [num(r"load=([\d.]+)", r[2]) for r in g]
    secs = [num(r"([\d.]+)s$", r[5]) for r in g]
    passed = sum(1 for r in g if r[6] == "rc=0")
    t = [r[8] for r in g]
    if name in ("standin", "heavy", "old"):
        st = [num(r"start-mark=\+([\d.-]+)", x) for x in t]
        tot = [num(r"s1-total<=([\d.-]+)", x) for x in t]
        extra = f"start mark from S1 spawn {rng(st)} s, S1 total <= {rng(tot)} s"
    else:
        st = [num(r"start-mark=\+([\d.-]+)", x) for x in t]
        en = [num(r"end-from-file-start=\+([\d.-]+)", x) for x in t]
        em = [num(r"end-mark=\+([\d.-]+)", x) for x in t]
        extra = f"start mark from file start {rng(st)} s, end mark from file start {rng(en)} s, end mark after start mark {rng(em)} s"
    print(f"{name}: {len(g)} runs, {passed} passed, load {rng(loads)}, file {rng(secs)} s, {extra}")
    for r in g:
        if r[6] != "rc=0":
            print("   ", r[0], r[2], r[6], r[7], "|", r[10] if len(r) > 10 else "")
