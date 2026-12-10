#!/usr/bin/env bash
# gate.sh: wait until the 1-minute load is 4 or less, then print it
until awk '{exit !($1 <= 4)}' /proc/loadavg; do sleep 5; done
echo "gate: $(date -u +%T) load $(cut -d' ' -f1-3 /proc/loadavg)"
