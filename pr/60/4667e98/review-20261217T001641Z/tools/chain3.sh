#!/usr/bin/env bash
set -u
S=<scratch>
cd $S/tools
python3 probes.py > $S/logs/probes-progress.txt 2>&1; echo "probes exit $?" >> $S/logs/probes-progress.txt
python3 probes2.py > $S/logs/probes2-progress.txt 2>&1; echo "probes2 exit $?" >> $S/logs/probes2-progress.txt
python3 failclosed.py > $S/logs/failclosed-progress.txt 2>&1; echo "failclosed exit $?" >> $S/logs/failclosed-progress.txt
while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -ge 6 ]; do sleep 30; done
python3 mutants3.py > $S/logs/mutants3-progress.txt 2>&1
echo "chain done" >> $S/logs/mutants3-progress.txt
