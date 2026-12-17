#!/usr/bin/env bash
# Reproduce the qa-scripts stall: qa.test.sh's own fx, given a fake token for which the
# NUL-free deflate loop can never succeed, never returns.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
clone="${1:?clone}"
work="$(mktemp -d -p "$here")"
awk '/^fx\(\) \{/{p=1} p{print} p && /^\}$/{exit}' "$clone/scripts/qa/qa.test.sh" > "$work/fx.sh"
python3 -I - "$work/tok" <<'EOF'
import base64, os, re, sys, zlib
def fake_token():
    while True:
        b = re.sub(rb'[^A-Za-z0-9]', b'', base64.b64encode(os.urandom(60)))
        if len(b) >= 36:
            return b'ghp_' + b[:36]
looked = 0
while True:
    looked += 1
    tok = fake_token()
    d = b"authorization: token " + tok
    if any(b"\0" not in zlib.compress(d + b" " + os.urandom(8).hex().encode()) for _ in range(20000)):
        continue
    open(sys.argv[1], "wb").write(tok)
    print(f"found after {looked} fake tokens: one whose loop did not end in 20000 tries (token not printed)")
    break
EOF
. "$work/fx.sh"
start=$SECONDS
timeout 60 bash -c '. "$1"; fx "$2" zlibtail "$(cat "$3")"' _ "$work/fx.sh" "$work/out.bin" "$work/tok"
code=$?
echo "qa.test.sh's fx zlibtail with that token: exit $code after $((SECONDS - start)) s (124 = still looping when timeout stopped it)"
rm -rf -- "$work"
