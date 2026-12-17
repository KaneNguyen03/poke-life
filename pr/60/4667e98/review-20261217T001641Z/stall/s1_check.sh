#!/usr/bin/env bash
set -u
here="$(cd "$(dirname "$0")" && pwd)"
clone="${1:?clone}"
work="$(mktemp -d -p "$here")"
git -C "$clone" show a27c75e:scripts/qa/qa.test.sh | awk '/^fx\(\) \{/{p=1} p{print} p && /^\}$/{exit}' > "$work/fx-old.sh"
awk '/^fx\(\) \{/{p=1} p{print} p && /^\}$/{exit}' "$clone/scripts/qa/qa.test.sh" > "$work/fx-new.sh"
python3 -I - "$work" <<'EOF'
import base64, os, re, sys, zlib
work = sys.argv[1]
def fake_token():
    while True:
        b = re.sub(rb'[^A-Za-z0-9]', b'', base64.b64encode(os.urandom(60)))
        if len(b) >= 36:
            return b'ghp_' + b[:36]
found, looked = 0, 0
while found < 3:
    looked += 1
    tok = fake_token()
    d = b"authorization: token " + tok
    if any(b"\0" not in zlib.compress(d + b" " + os.urandom(8).hex().encode()) for _ in range(20000)):
        continue
    found += 1
    with open(os.path.join(work, f"tok{found}"), "wb") as f:
        f.write(tok)
print(f"three tokens whose old search failed 20000 tries, found among {looked} fake tokens (not printed)")
EOF
for i in 1 2 3; do
  s=$(date +%s.%N)
  timeout 30 bash -c '. "$1"; fx "$2" zlibtail "$(cat "$3")"' _ "$work/fx-old.sh" "$work/old$i.bin" "$work/tok$i"; old=$?
  m=$(date +%s.%N)
  bash -c 'fail=0; . "$1"; fx "$2" zlibtail "$(cat "$3")"; echo "fail=$fail"' _ "$work/fx-new.sh" "$work/new$i.bin" "$work/tok$i" > "$work/new$i.out" 2>&1; new=$?
  e=$(date +%s.%N)
  echo "token $i: a27c75e's fx exit $old after $(echo "$m - $s" | bc | cut -c1-5) s (124 = stopped by timeout 30); the head's fx exit $new after $(echo "$e - $m" | bc | cut -c1-5) s, $(cat "$work/new$i.out"), fixture $(stat -c %s "$work/new$i.bin" 2>/dev/null || echo none) bytes"
done
rm -rf -- "$work"
