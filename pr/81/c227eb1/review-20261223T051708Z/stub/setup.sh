#!/usr/bin/env bash
set -eu
S=<scratch>/stub
C=<scratch>/clone
mkdir -p "$S/bin" "$S/fullbin"
cat > "$S/bin/claude" <<'EOF'
#!/bin/sh
echo "0.0.0-stub (Claude Code)"
EOF
cat > "$S/bin/getent" <<'EOF'
#!/bin/sh
if [ "$1" = ahosts ] && [ "$2" = gw-fake.example.internal ]; then
  [ -n "${STUB_NORESOLVE:-}" ] && exit 2
  printf '203.0.113.9     STREAM gw-fake.example.internal\n203.0.113.9     DGRAM\n2001:db8::9     STREAM\n'
  exit 0
fi
exec /usr/bin/getent "$@"
EOF
for t in cp mv mkdir mktemp; do
  cat > "$S/fullbin/$t" <<EOF
#!/bin/sh
for a in "\$@"; do case "\$a" in "\$FULL_STORE"*) echo "$t: No space left on device" >&2; exit 1 ;; esac; done
exec /usr/bin/$t "\$@"
EOF
done
cat > "$C/scripts/docker.sh" <<'EOF'
#!/usr/bin/env bash
base=""; prev=""
for a in "$@"; do [ "$prev" = -v ] && [[ "$a" == *:/eval ]] && base="${a%:/eval}"; prev="$a"; done
U="$ANTHROPIC_BASE_URL"; T="$ANTHROPIC_AUTH_TOKEN"
printf '{"type":"assistant","message":{"content":[{"type":"text","text":"calling %s with %s"}]}}\n' "$U" "$T"
echo "Error: connect ECONNREFUSED 203.0.113.9:8443, then [2001:db8::9]:8443, host gw-fake.example.internal:8443; later 198.51.100.4:8443" >&2
printf 'review: %s %s 203.0.113.9 2001:db8::9\n' "$U" "$T" > "$base/out/review.md"
case "${STUB_MODE:-}" in
  unreadable) chmod 000 "$base/out/review.md" ;;
  readonly) chmod 444 "$base/out/review.md" ;;
  probefail) printf 'x\n' > "$base/out/probe.md"; chmod 000 "$base/out/probe.md" ;;
  slow) : > "$STUB_MARK.started"; sleep 5 ;;
esac
[ -z "${STUB_REVIEW:-}" ] || cp "$STUB_REVIEW" "$base/out/review.md"
echo '{"type":"result","subtype":"success","is_error":false,"total_cost_usd":0.01}'
[ -z "${STUB_MARK:-}" ] || : > "$STUB_MARK"
exit 0
EOF
chmod +x "$S"/bin/* "$S"/fullbin/* "$C/scripts/docker.sh"
echo ok
