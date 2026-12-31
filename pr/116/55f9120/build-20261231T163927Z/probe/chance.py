from fractions import Fraction as F
from collections import Counter
def waits(w, m=1): return [r * w * m // 32768 for r in range(32768)]
p = same = F(1)
for w in (100, 200, 400):
    p *= F(sum(1 for x in waits(w, 2) if x <= w), 32768)
    same *= sum(F(n, 32768) ** 2 for n in Counter(waits(w)).values())
print("main's sample: a draw from twice the window passes 1 time in", round(float(1 / (p * p)), 1))
print("main's sample, kept: two correct saves draw the same three waits 1 time in", round(float(1 / same)))
def sim(r, cap=True, m=1, limit=1000):
    clock = 1; deadline = limit; w = 100; out = []
    while True:
        left = deadline - clock; clock += 1
        if left <= 0: break
        wait = r * w * m // 32768
        if cap: wait = min(wait, left)
        out.append(wait); clock += wait; last = clock; clock += 1
        if deadline - last <= 0: break
        w = min(w * 2, 400)
    return out, last
for r in (32767, 16384):
    print("RANDOM", r, "as it is", sim(r), "no cap", sim(r, cap=False), "twice the window", sim(r, m=2))
