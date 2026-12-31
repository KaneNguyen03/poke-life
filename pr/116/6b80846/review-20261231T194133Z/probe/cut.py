# cut.py <qa.test.sh> <scripts/qa dir under test> <out> <blocks: race,arch,rebuild,n410,nreb>
# Cuts whole line ranges out of a qa.test.sh, unchanged, behind its own preamble.
import sys
src, here, out, blocks = sys.argv[1:5]
L = open(src).read().split("\n"); b = blocks.split(",")
def at(p, start=0):
    for i in range(start, len(L)):
        if L[i].startswith(p): return i
    raise SystemExit("no line starts with " + p)
def rng(a, z): i = at(a); return L[i:at(z, i + 1)]
o = L[:at('here="$(cd')] + ['here="%s"' % here] + L[at('repo="$(git'):at("masked() {")]
o += rng("save() {", "# M1:")
logzip = L[at("logzip() {"):at("logzip() {") + 4]
gh = rng('mkdir -p "$t/bin" "$t/stub/api"', "# archive-ci-run.sh: run 500")
common = L[at('QA="Independent'):at('QA="Independent') + 2] + [L[at("scopeval=")]]
if "race" in b: o += rng('git init -q --bare "$t/racing.git"', "# S4, M5:")
elif "arch" in b: o += rng('mkdir -p "$t/clock"', 'chmod 700 "$t/racing.git') + ['chmod 700 "$t/clock/date" "$t/clock/sleep"']
if "arch" in b: o += gh + common + rng('mkdir -p "$t/stub2/api"', 'R="$t/rb"; mkdir')
elif "n410" in b:
    o += gh + common + rng('mkdir -p "$t/stub2/api"', 'cat > "$t/racegit"')
    o += [L[at("held15() {")], L[at("apr 15 77@")], 'touch "$t/stub2/run-view"; chmod +x "$t/stub2/run-view"']
    o += rng("printf '#!/bin/sh\\necho 305", "apr 15 82@")
if "rebuild" in b: o += (logzip + common) + rng('R="$t/rb"; mkdir', "# qa-log.mjs: the last QA review")
elif "nreb" in b:
    o += (logzip + common) + rng('R="$t/rb"; mkdir', 'ok "$(rb "$t/rb.git" --dry-run --all)')
    o += [L[at('ok "$(rb "$t/rb.git" --all) $(git -C "$t/rb.git" merge-base')], L[at("stamp=")], L[at('tip="$(git')], L[at("fillsave() {")]]
    o += [L[at('ok "$(fillsave review-20261201T000000Z/run-11.log "==>')]] + rng("M1=pr/14", "# qa-log.mjs: the last QA review")
o += ['echo "cut: $pass/$((pass + fail)) passed"', '[ "$fail" = 0 ]']
open(out, "w").write("\n".join(o) + "\n")
