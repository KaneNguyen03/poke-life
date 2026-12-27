#!/usr/bin/env bash
set -u
V=<scratch>
rc="$V/mut/evals/review/run-case.sh"; tf="$V/mut/evals/review/run-case.test.mjs"
for m in M1-trap-removed M2-trap-ignores M3-trap-no-exit M4-trap-exit-0 M5-no-wait; do
  cp "$V/mutants/$m.sh" "$rc"
  "$V/tools/drive-m.sh" "mut-$m" 1 1
  cp "$V/mutants/orig.sh" "$rc"
done
git -C "$V/mut" diff --quiet || { echo "mut clone not clean" >&2; exit 1; }
python3 -I - "$tf" <<'PY'
import sys
p = sys.argv[1]; t = open(p).read()
line = ': > "\\${STUB_MARK:-/dev/null}"\n'
assert t.count(line) == 1, 'end mark line'
open(p, 'w').write(t.replace(line, ''))
PY
git -C "$V/mut" diff --stat
"$V/tools/drive-m.sh" mut-T6-stub-end-mark-removed 1 1
git -C "$V/mut" checkout -q -- evals/review/run-case.test.mjs
cp "$V/mutants/M1-trap-removed.sh" "$V/mainmut/evals/review/run-case.sh"
"$V/tools/drive-m.sh" mainmut-M1-trap-removed 1 1
git -C "$V/mainmut" checkout -q -- evals/review/run-case.sh
git -C "$V/mut" status --short; git -C "$V/mainmut" status --short
