import { readFileSync } from 'node:fs';
const [themePath, refPath] = process.argv.slice(2);
const block = (src, re) => { const m = re.exec(src); if (!m) return ''; let i = src.indexOf('{', m.index) + 1, d = 1; const s = i; while (d && i < src.length) { if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; } return src.slice(s, i - 1); };
const toks = (b) => Object.fromEntries([...b.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.replace(/\s+/g, ' ').trim()]));
const t = readFileSync(themePath, 'utf8'), r = readFileSync(refPath, 'utf8');
const pairs = [['light', toks(block(t, /@theme\s*\{/)), toks(block(r, /:root\s*\{/))], ['dark', toks(block(block(t, /@media \(prefers-color-scheme: dark\)\s*\{/), /:root\s*\{/)), toks(block(block(r, /@media \(prefers-color-scheme: dark\)\s*\{/), /:root\s*\{/))]];
for (const [mode, a, b] of pairs) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  let same = 0; const diff = [];
  for (const k of keys) { if (a[k] === b[k]) same++; else diff.push(`${k}: theme.css ${a[k] ?? '(absent)'} | tokens.css ${b[k] ?? '(absent)'}`); }
  console.log(`${mode}: ${same} equal, ${diff.length} differ`);
  for (const d of diff) console.log('  ' + d);
}
