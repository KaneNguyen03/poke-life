// same scan, but type-only imports count too and re-exports (export { x } from) are included
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
const root = resolve(process.argv[2]);
const files = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(n)) files.push(p); } };
walk(root);
const graph = new Map();
for (const f of files) {
  const deps = [];
  for (const m of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
    const base = resolve(dirname(f), m[1]).replace(/\.js$/, '');
    const hit = [base + '.ts', base + '.tsx', join(base, 'index.ts')].find(existsSync);
    if (hit) deps.push(hit);
  }
  graph.set(f, deps);
}
let i = 0; const idx = new Map(), low = new Map(), st = [], on = new Set(), out = [];
const sc = (v) => { idx.set(v, i); low.set(v, i); i++; st.push(v); on.add(v);
  for (const w of graph.get(v)) { if (!idx.has(w)) { sc(w); low.set(v, Math.min(low.get(v), low.get(w))); } else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w))); }
  if (low.get(v) === idx.get(v)) { const c = []; let w; do { w = st.pop(); on.delete(w); c.push(w); } while (w !== v); if (c.length > 1) out.push(c); } };
for (const f of files) if (!idx.has(f)) sc(f);
console.log(`${files.length} files (tests included, type-only and dynamic imports included); cycles: ${out.length}`);
for (const c of out) console.log('  ' + c.map((f) => relative(root, f)).sort().join(' <-> '));
