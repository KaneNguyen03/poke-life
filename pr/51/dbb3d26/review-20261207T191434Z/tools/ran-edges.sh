#!/usr/bin/env bash
set -uo pipefail
qa="$1"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
pass=0; fail=0
eval "$(grep -E '^ok\(\) \{' "$qa")"
eval "$(sed -n '/^shown() {/,/^}/p' "$qa")"
eval "$(grep -E '^ran\(\) \{' "$qa")"
printf 'one\ntwo\n' > "$t/two"
echo "== pass: ran 0"; ran 0 "a passing file" "$t/two" > "$t/o"; cat "$t/o"; echo "lines: $(wc -l < "$t/o"), pass=$pass fail=$fail"
echo "== fail, 2 lines with final newline: ran 1"; ran 1 "a failing file" "$t/two" > "$t/o"; cat -A "$t/o"; echo "pass=$pass fail=$fail"
printf 'one\ntwo' > "$t/nonl"
echo "== fail, no final newline"; ran 3 "no newline" "$t/nonl" > "$t/o"; cat -A "$t/o"
: > "$t/empty"
echo "== fail, empty output"; ran 1 "empty" "$t/empty" > "$t/o"; cat -A "$t/o"; echo "(old sed printed $(sed 's/^/     | /' "$t/empty" | wc -l) lines)"
printf 'ok \xff\xfe bytes\n' > "$t/bin"
echo "== fail, bytes that are not UTF-8"; ran 1 "bytes" "$t/bin" > "$t/o"; od -c "$t/o" | head -3; echo "(old sed: $(sed 's/^/     | /' "$t/bin" | od -c | head -1))"
seq 1 200000 > "$t/long"
echo "== fail, 200000 lines"; s=$(date +%s%N); ran 1 "long" "$t/long" > "$t/o"; e=$(date +%s%N); echo "printed $(wc -l < "$t/o") lines in $(( (e - s) / 1000000 )) ms; first $(sed -n 2p "$t/o"); last $(tail -1 "$t/o")"
echo "== fail, missing file"; ran 1 "missing" "$t/nope" > "$t/o" 2> "$t/e"; echo "stdout lines $(wc -l < "$t/o"); stderr first line: $(head -1 "$t/e" | cut -c1-100)"
printf 'a\r\nb\r\n' > "$t/crlf"
echo "== fail, CRLF"; ran 1 "crlf" "$t/crlf" > "$t/o"; cat -A "$t/o"
echo "== counts: pass=$pass fail=$fail (want pass=1 fail=7)"
