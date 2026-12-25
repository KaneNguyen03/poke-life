import { readFileSync } from 'node:fs';
const run = new Function(readFileSync('sim3.mjs', 'utf8').split('const old')[0] + 'return run;')();
const jit = (first, cap) => (k, r) => r() * Math.min(cap, first * 2 ** (k - 1));
for (const C of [0.3, 1]) for (const [name, f] of [['2..8', jit(2, 8)], ['0.5..2', jit(0.5, 2)], ['0.2..1.6', jit(0.2, 1.6)], ['old', (k) => (k >= 5 ? null : k * 2)]]) {
  const res = []; for (let seed = 1; seed <= 300; seed++) res.push(run(30, f, seed, C));
  const worst = res.map((r) => r.worst).sort((a, b) => a - b);
  console.log(`cycle ${C}s`, name.padEnd(9), 'fails', res.filter((r) => r.failed).length, '/300; worst save p50', worst[150].toFixed(1), 'p99', worst[296].toFixed(1), 'max', worst[299].toFixed(1));
}
