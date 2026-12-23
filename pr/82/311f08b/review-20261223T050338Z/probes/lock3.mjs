import fs from 'node:fs';
const [b, a, m, h] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const J = (x) => JSON.stringify(x);
let bad = 0, authorKeys = [], mainKeys = [];
const keys = new Set([...Object.keys(b.packages), ...Object.keys(a.packages), ...Object.keys(m.packages), ...Object.keys(h.packages)]);
for (const k of keys) {
  const vb = J(b.packages[k]), va = J(a.packages[k]), vm = J(m.packages[k]), vh = J(h.packages[k]);
  const ca = va !== vb, cm = vm !== vb;
  if (ca) authorKeys.push(k);
  if (cm) mainKeys.push(k);
  let want;
  if (ca && cm) { if (va === vm) want = va; else { console.log('BOTH CHANGED', k); want = null; } }
  else want = ca ? va : cm ? vm : vb;
  if (want !== null && want !== vh) { bad++; console.log('MISMATCH', k, '\n head', vh, '\n want', want); }
  if (want === null) console.log('  head', vh, '\n  author', va, '\n  main', vm);
}
const top = (o) => J({ ...o, packages: undefined });
console.log('top-level same as author?', top(h) === top(a), 'as main?', top(h) === top(m));
console.log('author changed', authorKeys.length, 'keys:', authorKeys.join(', '));
console.log('main (#83) changed', mainKeys.length, 'keys:', mainKeys.join(', '));
console.log('mismatches', bad);
