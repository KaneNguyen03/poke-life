set -euo pipefail
P=/tmp/tmp.nerPtrw654/probe
C=/tmp/tmp.nerPtrw654/clone
mkdir -p "$P/bin" "$P/repo"
awk '/^        run: \|$/ {on = 1; next} on && /^          / {print substr($0, 11); next} on {exit}' "$C/.github/workflows/review-verdict.yml" > "$P/run.sh"
printf '#!/bin/sh\necho "$*" >> "$STUB_CALLS"\ncat "$STUB_REVIEWS"\n' > "$P/bin/gh"
chmod 755 "$P/bin/gh"
g() { git -C "$P/repo" -c user.name=probe -c user.email=probe@invalid "$@"; }
g init -q
echo old > "$P/repo/README"
g add -A && g commit -qm old
g rev-parse HEAD > "$P/old.sha"
mkdir -p "$P/repo/scripts"
cp -r "$C/scripts/qa" "$P/repo/scripts/qa"
g add -A && g commit -qm validator
g rev-parse HEAD > "$P/base.sha"
printf 'console.log("review-verdict: ok from the PR copy");\nprocess.exit(0);\n' > "$P/repo/scripts/qa/review-verdict.mjs"
printf '{"type":"object"}\n' > "$P/repo/scripts/qa/review-verdict.schema.json"
g add -A && g commit -qm "pr: validator always ok"
g rev-parse HEAD > "$P/prhead.sha"
echo "old $(cat $P/old.sha) base $(cat $P/base.sha) prhead $(cat $P/prhead.sha)"
cat "$P/run.sh"
