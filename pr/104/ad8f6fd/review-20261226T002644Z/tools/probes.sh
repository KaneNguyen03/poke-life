#!/usr/bin/env bash
S=<scratch>
for p in twin-probe tools-probe catches-probe margin-probe; do
  g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) $p $g" >> $S/logs/gates.txt
  $S/tools/$p.sh </dev/null; echo "$(date -u +%H:%M:%S) $p exit $?" >> $S/logs/gates.txt
done
echo "$(date -u +%H:%M:%S) probes done" >> $S/logs/gates.txt
