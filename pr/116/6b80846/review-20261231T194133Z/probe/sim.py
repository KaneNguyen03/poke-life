# What save-log.sh's loop must print, from its formula and the stand-in clock (each reading moves it 1 ms). Written before any run.
import sys
def sim(r, limit=1000, w=100, wmax=400, extra=0, cap_reads=100):
    now, reads, waits = 0, 0, []
    def read():
        nonlocal now, reads
        if reads == cap_reads: raise StopIteration
        v = now; now += 1; reads += 1; return v
    last = read(); deadline = last + limit
    try:
        while True:
            for _ in range(extra): last = read()
            last = read(); left = deadline - last
            if left <= 0: break
            p = min(r * w // 32768, left); waits.append(p); now += p
            last = read()
            if deadline - last <= 0: break
            w = min(w * 2, wmax)
        end = "deadline"
    except StopIteration: end = "stand-in date stops after 100 readings"
    return " ".join("%d.%03d" % divmod(p, 1000) for p in waits), last, reads, end
if __name__ == "__main__":
    for r in (32767, 16384, 0, 1, 16383, 32766):
        for x in ((0,) if r not in (32767, 16384) else (0, 1)):
            w, last, reads, end = sim(r, extra=x)
            if len(w) > 90: w = "%d waits of %s" % (w.count(" ") + 1, w.split()[0])
            print(f"RANDOM={r} extra_reads={x}: {w} | last reading +{last} | {reads} readings | {end}")
