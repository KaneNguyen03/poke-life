import glob, re
S = '<S>'
LIMITS = {
    'when the receiver never answers': 9000,
    'when the receiver refuses the connection': 9000,
    'when the receiver redirects': 9000,
    'reports a job that systemd stops at its time limit': 10000,
    'shows the DSN in no command line': None,
    'waits for the database to answer before it': None,
    'when an interrupt lands after the swap and a SIGINT follows': None,
    'when an interrupt lands after the swap and a SIGTERM follows': None,
}
worst = {}
for f in sorted(glob.glob(f'{S}/out/loop/run-*.log'), key=lambda p: int(re.findall(r'\d+', p)[-1])):
    n = int(re.findall(r'\d+', f)[-1])
    for line in open(f, encoding='utf8', errors='replace'):
        m = re.match(r'\s*[✔✖] (.*) \(([\d.]+)ms\)$', line.rstrip())
        if not m:
            continue
        name, ms = m.group(1), float(m.group(2))
        for key in LIMITS:
            if key in name:
                k = name[:110]
                if ms > worst.get(k, (0, 0))[0]:
                    worst[k] = (ms, n)
for k, (ms, n) in sorted(worst.items(), key=lambda kv: -kv[1][0]):
    lim = next((v for key, v in LIMITS.items() if key in k), None)
    print(f'{ms/1000:6.2f} s (run {n}{", busy" if n >= 16 else ""})' + (f' limit {lim/1000:.0f} s' if lim else '') + f'  {k}')
