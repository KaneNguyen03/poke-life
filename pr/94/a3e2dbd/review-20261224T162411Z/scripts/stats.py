import statistics
import sys

d = sys.argv[1]
exits = [tuple(map(int, l.split())) for l in open(f"{d}/exits.txt")]
red = [i for i, e in exits if e != 0]
loads = [float(l) for l in open(f"{d}/load.txt")]
print(f"{d}: runs {len(exits)}, red {len(red)} {red[:20]}")
print(f"  load 1-min during loop: min {min(loads):.2f} max {max(loads):.2f} mean {statistics.mean(loads):.2f}")
try:
    counts = {int(a): int(b) for a, b in (l.split() for l in open(f"{d}/counts.txt"))}
except FileNotFoundError:
    counts = {}
if counts:
    v = list(counts.values())
    print(f"  counts {len(v)}: min {min(v)} max {max(v)} mean {statistics.mean(v):.2f} sd {statistics.pstdev(v):.2f}")
    print(f"  runs with count <= 50: {sum(1 for x in v if x <= 50)} {sorted(x for x in v if x <= 50)}")
    print(f"  distinct counts: {sorted(set(v))[:10]}{'...' if len(set(v)) > 10 else ''}")
    print(f"  red runs' counts: {[counts.get(i) for i in red]}")
    missing = [i for i, _ in exits if i not in counts]
    print(f"  runs with no count logged: {missing}")
