// 30 savers; each attempt: fetch done at s+1, push lands at s+3; lands iff ref unchanged since fetch.
function run(n, waitFn, seed, C = 3) {
  let x = seed; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const ev = []; // [time, id, kind]
  const st = [];
  for (let i = 0; i < n; i++) { st.push({ k: 0, seen: 0, start: rnd() * 2, end: null }); ev.push([st[i].start, i, 'fetch']); }
  let ver = 0; let lastLand = 0;
  while (ev.length) {
    ev.sort((a, b) => a[0] - b[0]);
    const [t, i, kind] = ev.shift(); const s = st[i];
    if (kind === 'fetch') { s.seen = ver; ev.push([t + C + rnd() * C / 6, i, 'push']); }
    else if (s.seen === ver) { ver++; s.end = t; lastLand = t; }
    else { s.k++; const w = waitFn(s.k, rnd); if (w === null) { s.end = -t; continue; } ev.push([t + w, i, 'fetch']); }
  }
  const failed = st.filter((s) => s.end < 0).length;
  const worst = Math.max(...st.map((s) => Math.abs(s.end) - s.start));
  return { failed, worst, lastLand };
}
const old = (k) => (k >= 5 ? null : k * 2);
const jit = (first, cap) => (k, r) => r() * Math.min(cap, first * 2 ** (k - 1));
for (const [name, f] of [['old fixed', old], ['jitter 2..32', jit(2, 32)], ['jitter 2..16', jit(2, 16)], ['jitter 4..32', jit(4, 32)], ['jitter 1..32', jit(1, 32)]]) {
  const res = []; for (let seed = 1; seed <= 400; seed++) res.push(run(30, f, seed));
  const worst = res.map((r) => r.worst).sort((a, b) => a - b);
  const failed = res.filter((r) => r.failed).length;
  console.log(name.padEnd(14), 'runs with a failure:', failed, '/400  worst save p50', worst[200].toFixed(0), 'p99', worst[396].toFixed(0), 'max', worst[399].toFixed(0), 's');
}
