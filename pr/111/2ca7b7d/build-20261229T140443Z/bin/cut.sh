#!/usr/bin/env bash
# cut.sh <qa.test.sh> : prints the race, variable and archive-race checks with what they need
f="$1"
at() { grep -nE -m1 "$1" "$f" | cut -d: -f1; }
sed -n '1,7p' "$f"; echo 'here="${QA_HERE:?}"; repo="${QA_REPO:?}"'; sed -n '10,16p' "$f"
grep -m1 '^save() ' "$f"; grep -m1 '^mkdir -p "\$t/logs" && echo "hello"' "$f"
sed -n "$(at '^git init -q --bare "\$t/racing.git"'),$(($(at '^# S4, M5') - 1))p" "$f"
sed -n "$(at '^mkdir -p "\$t/bin" "\$t/stub/api"'),$(at '^chmod \+x "\$t/bin/gh"')p" "$f"
grep -m1 '^QA=' "$f"; grep -m1 '^sha=1234567890' "$f"
sed -n "$(at '^mkdir -p "\$t/stub2/api"'),$(($(at '^apr 15 71@') - 1))p" "$f"
echo 'echo "cut: $pass/$((pass + fail)) passed"; [ "$fail" -eq 0 ]'
