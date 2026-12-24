import glob, re, collections
runs = sorted(glob.glob('<scratch>/logs/loop/run-*.txt'), key=lambda p: int(re.search(r'run-(\d+)', p).group(1)))
mx = {'plain': collections.defaultdict(float), 'busy': collections.defaultdict(float)}
fails = []
for p in runs:
    n = int(re.search(r'run-(\d+)', p).group(1))
    kind = 'busy' if n > 25 else 'plain'
    for line in open(p):
        m = re.match(r'^\s{2,}([✔✖]) (.*) \(([\d.]+)ms\)$', line.rstrip())
        if m:
            mx[kind][m.group(2)] = max(mx[kind][m.group(2)], float(m.group(3)))
            if m.group(1) == '✖':
                fails.append((n, m.group(2)))
print(f'runs read: {len(runs)}; failing test lines: {fails or "none"}')
names = sorted(set(mx['plain']) | set(mx['busy']), key=lambda k: -max(mx['plain'][k], mx['busy'][k]))
print('slowest tests, max ms over the runs (plain / busy):')
for k in names[:8]:
    print(f'  {mx["plain"][k]:8.0f} / {mx["busy"][k]:8.0f}  {k[:110]}')
for k in names:
    if 'one at a time' in k or 'touches nothing' in k:
        print(f'  lock test: {mx["plain"][k]:.0f} / {mx["busy"][k]:.0f} ms (holder gets 300 ms, the deploy then runs)')
