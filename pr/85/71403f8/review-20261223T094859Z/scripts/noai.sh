#!/usr/bin/env bash
# run a command with every ANTHROPIC_* variable removed
args=()
for v in $(compgen -e | grep '^ANTHROPIC_'); do args+=(-u "$v"); done
exec env "${args[@]}" "$@"
