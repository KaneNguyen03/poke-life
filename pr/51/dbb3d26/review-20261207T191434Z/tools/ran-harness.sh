#!/usr/bin/env bash
set -uo pipefail
qa="$1"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
pass=0; fail=0
eval "$(grep -E '^ok\(\) \{' "$qa")"
eval "$(sed -n '/^shown() {/,/^}/p' "$qa")"
eval "$(grep -E '^ran\(\) \{' "$qa")"
start="$(grep -n "stub-fail.test.mjs\"$" "$qa" | head -1 | cut -d: -f1)"
end="$(grep -n 'a passing test file prints its one ok line, and nothing else' "$qa" | cut -d: -f1)"
[ -n "$start" ] && [ -n "$end" ] || { echo "harness: stub block not found"; exit 2; }
echo "harness: running qa.test.sh lines $start-$end with its own ok(), shown() and ran()"
eval "$(sed -n "${start},${end}p" "$qa")"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
