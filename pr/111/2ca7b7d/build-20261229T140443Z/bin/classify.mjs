import { readFileSync } from 'node:fs';
const read = (f) => new Map(readFileSync(f, 'utf8').trim().split('\n').map((l) => { const [k, ...v] = l.split('\t'); return [k, v]; }));
const [a, b] = process.argv.slice(2).map(read);
const n = {}; let same = 0;
for (const [k, m] of a) {
  const h = b.get(k);
  if (!h) { console.log('MISSING', k); continue; }
  const changed = ['exit', 'last line', 'saved', 'late tries', 'remote'].filter((_, i) => m[i] !== h[i]);
  if (!changed.length) { same++; continue; }
  const [mode, remote, path, rv] = k.split(' ');
  const bad = !['unset', 'good'].includes(rv);
  let rule = 'UNEXPLAINED';
  if (bad && path === 'outside' && m[0] === '1' && h[0] === '2' && changed.join() === 'exit,last line') rule = '2 order';
  else if (bad && path === 'inside' && changed.join() === 'last line') rule = '2 words';
  else if (remote === 'forever' && changed.join() === 'late tries' && h[3] === 'late:0') rule = '1';
  else if (['plain', 'dir'].includes(mode) && remote === 'part' && m[0] === '0' && h[0] === '1') rule = '3 part';
  else if (['plain', 'dir'].includes(mode) && remote === 'whole' && changed.join() === 'last line,saved' && h[2] === 'saved:1') rule = '3 whole';
  n[rule] = (n[rule] ?? 0) + 1;
  if (!rule.startsWith('2')) console.log(`rule ${rule} | ${k} | ${changed.join(', ')} | main: ${m.join(' ; ')} | head: ${h.join(' ; ')}`);
}
console.log(`cases ${a.size}, same ${same}, differences ${JSON.stringify(n)}`);
