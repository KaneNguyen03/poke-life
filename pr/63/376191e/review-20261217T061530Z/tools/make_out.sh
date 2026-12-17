#!/usr/bin/env bash
# Copies the logs into <scratch>/out with fake tokens, scratch paths, home paths and loopback ports masked.
set -euo pipefail
S=<scratch>
rm -rf "$S/out"; mkdir -p "$S/out"
cp -R "$S/logs/." "$S/out/"
cp "$S/review.md" "$S/verdict.json" "$S/out/" 2>/dev/null || true
find "$S/out" -type f -print0 | while IFS= read -r -d '' f; do
  sed -i -E 's/(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}/\1_<fake, masked>/g; s#/tmp/tmp\.[A-Za-z0-9]+#<scratch>#g; s#/tmp/claude-[0-9]+[^ ]*#<tmp>#g; s#/home/[a-z0-9_-]+#<home>#g; s#(127\.0\.0\.1|localhost):[0-9]{2,5}#\1:<port>#g' "$f"
done
echo "files: $(find "$S/out" -type f | wc -l)"
grep -rlE '/tmp/tmp\.|/home/|(127\.0\.0\.1|localhost):[0-9]|ghp_[A-Za-z0-9]{20,}|\.ts\.net|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.' "$S/out" || echo "no machine path, port, tailnet address or token shape left"
