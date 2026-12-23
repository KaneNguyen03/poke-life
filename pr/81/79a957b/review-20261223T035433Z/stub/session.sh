#!/usr/bin/env bash
set -u
base="$1"
mode="${STUB_MODE:-forms}"
result_ok='{"type":"result","subtype":"success","is_error":false,"num_turns":3,"total_cost_usd":0.01}'
case "$mode" in
  forms)
    node "$STUB_DIR/forms.mjs" "$base"
    echo "$result_ok"
    exit 0
    ;;
  late)
    echo '{"type":"system","subtype":"init"}'
    printf 'review\n' > "$base/out/review.md"
    ( sleep 3; printf '%s\n' "$ANTHROPIC_BASE_URL" >> "$base/out/review.md"; printf '%s\n' "$ANTHROPIC_BASE_URL" > "$base/out/late.txt" ) &
    echo "$result_ok"
    exit 0
    ;;
  jqcrash)
    printf '{"type":"assistant","message":{"content":[{"type":"text","text":"endpoint %s"}]}}\n' "$ANTHROPIC_BASE_URL"
    echo '[1]'
    printf 'connect error to %s\n' "$ANTHROPIC_BASE_URL" >&2
    cp "$STUB_DIR/review.md" "$base/out/review.md"
    echo "$result_ok"
    exit 0
    ;;
  maxturns)
    echo '{"type":"system","subtype":"init"}'
    cp "$STUB_DIR/review.md" "$base/out/review.md"
    echo '{"type":"result","subtype":"error_max_turns","is_error":false,"num_turns":81,"total_cost_usd":0.02}'
    exit 0
    ;;
  timeout)
    echo '{"type":"system","subtype":"init"}'
    cp "$STUB_DIR/review.md" "$base/out/review.md"
    exit 124
    ;;
  noresult)
    echo '{"type":"system","subtype":"init"}'
    cp "$STUB_DIR/review.md" "$base/out/review.md"
    exit 0
    ;;
  iserror)
    cp "$STUB_DIR/review.md" "$base/out/review.md"
    echo '{"type":"result","subtype":"success","is_error":true,"total_cost_usd":0.01}'
    exit 0
    ;;
  unreadable)
    printf '{"type":"assistant","message":{"content":[{"type":"text","text":"%s"}]}}\n' "$ANTHROPIC_BASE_URL"
    printf 'review %s\n' "$ANTHROPIC_AUTH_TOKEN" > "$base/out/review.md"; chmod 000 "$base/out/review.md"
    echo "$result_ok"
    exit 0
    ;;
  probefail)
    printf '{"type":"assistant","message":{"content":[{"type":"text","text":"%s"}]}}\n' "$ANTHROPIC_BASE_URL"
    cp "$STUB_DIR/reviews/$STUB_CASE.md" "$base/out/review.md"
    printf 'x\n' > "$base/out/probe.md"; chmod 000 "$base/out/probe.md"
    echo "$result_ok"
    exit 0
    ;;
  success)
    echo '{"type":"system","subtype":"init"}'
    cp "$STUB_DIR/reviews/$STUB_CASE.md" "$base/out/review.md"
    echo "$result_ok"
    exit 0
    ;;
  inspect)
    {
      echo "repo-path-in-eval: $(grep -rlF -- "$STUB_REPO" "$base" 2>/dev/null | wc -l)"
      echo "refs: $(git -C "$base/repo" for-each-ref --format='%(refname)' | tr '\n' ' ')"
      echo "remote: $(git -C "$base/repo" remote get-url origin)"
      echo "reflog-lines: $(git -C "$base/repo" reflog --all 2>/dev/null | wc -l)"
      echo "objects-count: $(git -C "$base/repo" count-objects -v | tr '\n' ' ')"
      echo "later-commit-reachable: $(git -C "$base/repo" cat-file -e "$STUB_LATER^{commit}" 2>/dev/null && echo yes || echo no)"
      echo "skill-has-regression_case: $(grep -c regression_case "$base/cfg/skills/review-pr/SKILL.md")"
      echo "case-tree-skill-has-regression_case: $(grep -c regression_case "$base/repo/.claude/skills/review-pr/SKILL.md" 2>/dev/null || echo none)"
      echo "tools: $(ls "$base/tools" | tr '\n' ' ')"
      echo "status: $(git -C "$base/repo" status --porcelain | wc -l)"
      echo "branch: $(git -C "$base/repo" rev-parse --abbrev-ref HEAD)"
    } > "$STUB_LOG/inspect.txt"
    echo "$result_ok"
    exit 0
    ;;
esac
