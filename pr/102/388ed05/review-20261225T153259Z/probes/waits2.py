import sys, os, re
# waits2.py <outs-dir> <first-window-ms> <largest-window-ms>: printed waits and windows against the expected window sequence.
d, w0, wmax = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
n = over = badwin = 0; seqs = []
for f in sorted(x for x in os.listdir(d) if x.endswith('.out')):
    pairs = re.findall(r'^save-log: trying again in ([0-9.]+) s \(window ([0-9.]+) s\)$', open(os.path.join(d, f)).read(), re.M)
    w = w0; seq = []
    for wait, win in pairs:
        n += 1; seq.append(wait)
        if float(wait) * 1000 >= w: over += 1
        if round(float(win) * 1000) != w: badwin += 1
        w = min(w * 2, wmax)
    seqs.append(tuple(seq))
waited = [s for s in seqs if s]
print(f"{len(seqs)} racers, {len(waited)} waited; {n} waits, {over} at or past their window, {badwin} printed windows off the sequence; sequences distinct {len(set(waited))} of {len(waited)}")
