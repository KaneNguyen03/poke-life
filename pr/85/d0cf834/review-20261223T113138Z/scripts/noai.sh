#!/usr/bin/env bash
args=()
for v in $(compgen -e | grep '^ANTHROPIC_'); do args+=(-u "$v"); done
exec env "${args[@]}" "$@"
