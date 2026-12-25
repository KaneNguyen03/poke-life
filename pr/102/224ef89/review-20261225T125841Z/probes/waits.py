import sys, os, re
# waits.py <outs-dir> <first-window-ms> <largest-window-ms>: the waits the racers printed, against their windows.
d, w0, wmax = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
racers = sorted(f for f in os.listdir(d) if f.endswith('.out'))
seqs, over, n, attempts = [], 0, 0, []
for f in racers:
    waits = [float(x) for x in re.findall(r'^save-log: trying again in ([0-9.]+) s$', open(os.path.join(d, f)).read(), re.M)]
    seqs.append(tuple(waits)); w = w0
    for x in waits:
        n += 1
        if x * 1000 >= w: over += 1
        w = min(w * 2, wmax)
    attempts.append(len(waits) + 1)
firsts = [s[0] for s in seqs if s]
print(f"{len(racers)} racers; {sum(1 for s in seqs if s)} waited at least once; attempts per racer {min(attempts)}-{max(attempts)}; "
      f"{n} waits, {over} at or past their window; first waits distinct {len(set(firsts))} of {len(firsts)}; whole sequences distinct {len(set(seqs))} of {len(seqs)}")
