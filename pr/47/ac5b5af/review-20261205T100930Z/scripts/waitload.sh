#!/usr/bin/env bash
while awk '{exit !($1 > 4)}' /proc/loadavg; do sleep 15; done
echo "load ok: $(cut -d' ' -f1-3 /proc/loadavg) at $(date -u +%H:%M:%S)"
