// P(correct save reaches the stand-in's 100-reading cap): readings 1..100 all before the deadline,
// i.e. the 98 pauses drawn after readings 2..99 sum to under 4000 - 99 ms. pause = RANDOM*w/32768.
const LIM = 3901;
const pmf = (w) => { const p = new Float64Array(w); for (let r = 0; r < 32768; r++) p[Math.floor((r * w) / 32768)] += 1 / 32768; return p; };
let dist = new Float64Array(LIM); dist[0] = 1; let w = 100;
for (let k = 0; k < 98; k++) {
  const p = pmf(w), nd = new Float64Array(LIM);
  for (let s = 0; s < LIM; s++) if (dist[s]) for (let v = 0; v < w && s + v < LIM; v++) nd[s + v] += dist[s] * p[v];
  dist = nd; w = Math.min(w * 2, 400);
}
console.log('P(100-reading cap, correct save) =', dist.reduce((a, b) => a + b, 0));
// distribution of readings in racing 1 by simulation (bash RANDOM approximated uniform 0..32767)
const sims = 1e6; const hist = new Map(); let maxR = 0, minR = 1e9;
for (let i = 0; i < sims; i++) {
  let t = 1, w2 = 100, n = 1; // reading 1 at 0, clock now 1
  for (;;) { const r = t; n++; t++; if (r >= 4000) break; let pz = Math.floor((Math.floor(Math.random() * 32768) * w2) / 32768); if (pz > 4000 - r) pz = 4000 - r; t += pz; w2 = Math.min(w2 * 2, 400); }
  hist.set(n, (hist.get(n) || 0) + 1); maxR = Math.max(maxR, n); minR = Math.min(minR, n);
}
console.log('readings per racing save over', sims, 'sims: min', minR, 'max', maxR);
