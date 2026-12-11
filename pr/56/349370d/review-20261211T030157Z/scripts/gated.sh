#!/usr/bin/env bash
# usage: gated.sh <logdir> <name> <cmd...> ; waits for 1-min load <= 6, runs cmd in the clone, logs "$ cmd", output, exit
set -o pipefail
log=$1; n=$2; shift 2
until awk '{exit !($1 <= 6)}' /proc/loadavg; do sleep 20; done
{ echo "load at start: $(cut -d' ' -f1-3 /proc/loadavg)"; echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit $s; } > "$log/$n.txt" 2>&1
