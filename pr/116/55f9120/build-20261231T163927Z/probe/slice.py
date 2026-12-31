import sys
src, here, out, blocks = sys.argv[1:5]
L = open(src).read().split("\n")
def at(p, start=0):
    hits = [i for i in range(start, len(L)) if L[i].startswith(p)]
    assert hits, p
    return hits[0]
def rng(a, b): return L[at(a):at(b, at(a))]
o = L[:7] + [f'here="{here}"'] + L[8:at("masked() {")]
o += [L[at("save() {")], L[at("fake_token() {")], L[at('mkdir -p "$t/logs" &&')]]
b = blocks.split(",")
race = rng('git init -q --bare "$t/racing.git"', "# S4, M5:")
arch = [L[at("logzip() {") + i] for i in range(4)] + rng('mkdir -p "$t/bin" "$t/stub/api"', "# archive-ci-run.sh: run 500")
arch += rng('QA="Independent', "{ rev 1 o") + [L[at("scopeval=")]] + rng('mkdir -p "$t/stub2/api"', 'R="$t/rb"; mkdir')
if "race" in b: o += race
elif "arch" in b: o += rng('mkdir -p "$t/clock"', 'chmod 700 "$t/racing.git') + ['chmod 700 "$t/clock/date" "$t/clock/sleep"']
if "arch" in b: o += arch
if "rebuild" in b:
    o += ([] if "arch" in b else [L[at("logzip() {") + i] for i in range(4)] + [L[at("scopeval=")]])
    o += rng('R="$t/rb"; mkdir', "# qa-log.mjs: the last QA review")
lz = [L[at("logzip() {") + i] for i in range(4)]
if "new4" in b:
    r305 = at("printf '#!/bin/sh\\necho 305")
    o += lz + rng('mkdir -p "$t/bin" "$t/stub/api"', "# archive-ci-run.sh: run 500") + rng('QA="Independent', "{ rev 1 o") + rng('mkdir -p "$t/stub2/api"', 'cat > "$t/racegit"')
    o += [L[at("apr 15 77@")], L[at("held15() {")], "chmod +x \"$t/stub2/run-list\""] + L[r305:r305 + 6] + ['chmod +x "$t/stub2/run-view"']
    i = o.index(L[r305 + 1]); o.insert(i + 1, 'chmod +x "$t/stub2/run-view"')
if "new5" in b:
    if "new4" not in b: o += lz
    o += [L[at("scopeval=")]] + rng('R="$t/rb"; mkdir', 'ok "$(rb "$t/rb.git" --dry-run --all)')
    o += [L[at('ok "$(rb "$t/rb.git" --all) $(git -C "$t/rb.git" merge-base')], L[at('stamp="$(git -C "$t/rb.git"')], L[at('tip="$(git -C "$t/rb.git"')], L[at("fillsave() {")]]
    o += [L[at('ok "$(fillsave review-20261201T000000Z/run-11.log "==>')]] + rng("M1=pr/14", "# qa-log.mjs: the last QA review")
o += ['echo "slice: $pass/$((pass + fail)) passed"']
open(out, "w").write("\n".join(o) + "\n")
