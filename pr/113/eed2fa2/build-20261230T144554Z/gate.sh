#!/bin/bash
# gate.sh <log> : waits for load <= 15, at most 6 min, writes the load
for i in $(seq 1 24); do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN{exit !(l<=15)}' && break; [ "$i" = 24 ] || sleep 15; done
echo "start $(date -u +%H:%M:%SZ) load $(cut -d' ' -f1 /proc/loadavg) free $(df --output=avail -BM /tmp | tail -1)" | tee -a "$1"
