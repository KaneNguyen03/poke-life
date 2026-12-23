import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

const root = resolve(process.argv[2]);
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) files.push(p);
  }
};
walk(root);
const graph = new Map();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const deps = [];
  for (const m of src.matchAll(/^\s*(?:import|export)\s+(type\s+)?[^'"]*?from\s+['"](\.[^'"]+)['"]/gm)) {
    if (m[1]) continue;
    const base = resolve(dirname(f), m[2]).replace(/\.js$/, '');
    const hit = [base + '.ts', base + '.tsx', join(base, 'index.ts')].find(existsSync);
    if (hit) deps.push(hit);
  }
  graph.set(f, deps);
}
let index = 0;
const idx = new Map(), low = new Map(), stack = [], on = new Set(), sccs = [];
const strong = (v) => {
  idx.set(v, index); low.set(v, index); index++; stack.push(v); on.add(v);
  for (const w of graph.get(v) ?? []) {
    if (!idx.has(w)) { strong(w); low.set(v, Math.min(low.get(v), low.get(w))); }
    else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
  }
  if (low.get(v) === idx.get(v)) {
    const c = [];
    let w;
    do { w = stack.pop(); on.delete(w); c.push(w); } while (w !== v);
    if (c.length > 1) sccs.push(c);
  }
};
for (const f of files) if (!idx.has(f)) strong(f);
console.log(`${files.length} non-test files, value imports only; cycles (strongly connected sets): ${sccs.length}`);
for (const c of sccs) console.log('  ' + c.map((f) => relative(root, f)).sort().join(' <-> '));
