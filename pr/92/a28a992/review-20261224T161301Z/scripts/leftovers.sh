#!/bin/bash
# Read-only: who listens on this clone's API/web ports, and which processes run in a deleted
# planted-run worktree. Prints "none" when both are empty.
api=$1 web=$2
l=$(ss -ltnpH 2>/dev/null | grep -E ":($api|$web)\s")
p=$(for d in /proc/[0-9]*; do c=$(readlink "$d/cwd" 2>/dev/null) || continue; case "$c" in /tmp/planted-run-*) [ -O "$d" ] && echo "${d#/proc/} $c";; esac; done)
[ -z "$l$p" ] && echo "leftovers: none (ports $api/$web free; no process of mine in a planted-run tree)" || { echo "leftovers:"; echo "$l"; echo "$p"; }
