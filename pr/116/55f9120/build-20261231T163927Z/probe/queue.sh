#!/usr/bin/env bash
# queue.sh <done-file> <command-file>: run each line, one at a time
while read -r c; do [ -z "$c" ] || bash -c "$c"; done < "$2"; date -u > "$1"
