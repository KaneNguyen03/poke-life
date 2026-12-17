#!/usr/bin/env bash
# usage: redact.sh <scratch> <out>   copies <scratch>/logs and <scratch>/tools into <out>, machine paths replaced
set -euo pipefail
s="$1"; o="$2"
mkdir -p "$o"
cp -R "$s/logs" "$o/logs"
cp -R "$s/tools" "$o/tools"
find "$o" -type f -print0 | xargs -0 sed -i -E \
  -e "s#$s/clone#<clone>#g" -e "s#$s/main#<main-clone>#g" -e "s#$s/mut#<mutant-clone>#g" -e "s#$s#<scratch>#g" \
  -e 's#/tmp/planted-run-[A-Za-z0-9]+#<planted-worktree>#g' -e 's#/tmp/tmp\.[A-Za-z0-9]+#<tmp>#g' \
  -e 's#/tmp/claude-[0-9]+[^ ]*#<tmp>#g' -e 's#/home/[A-Za-z0-9._-]+#<home>#g' \
  -e 's#poke-life-clone-[0-9a-f]+#<db-project>#g' -e 's#tmp\.[A-Za-z0-9]{10}#<scratch-name>#g' \
  -e 's/([?&;]scope=)[A-Za-z0-9_]{8,}/\1REDACTED/g' -e 's/ghh_[A-Za-z0-9]{8,}/ghh_<fake>/g'
left="$(grep -rlE '/tmp/tmp\.[A-Za-z0-9]{6,}|/tmp/planted-run-[A-Za-z0-9]{4,}|/tmp/claude-|<home>|ghh_[A-Za-z0-9]{8,}|scope=[A-Za-z0-9_]{12,}' "$o" || true)"
if [ -n "$left" ]; then echo "still holds a path or token shape:"; grep -rnoE '/tmp/[^ ]{0,20}|/home/[^ ]{0,20}' $left | sed -E 's/ghh_[A-Za-z0-9]+/ghh_…/g' | head -20; exit 1; fi
echo "redacted copy at $o: $(find "$o" -type f | wc -l) files"
