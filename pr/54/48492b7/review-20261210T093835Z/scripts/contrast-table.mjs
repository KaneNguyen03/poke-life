import { readFileSync } from 'node:fs';

const [tokensFile, designFile] = process.argv.slice(2);
const css = readFileSync(tokensFile, 'utf8');
const md = readFileSync(designFile, 'utf8');
const darkAt = css.indexOf('@media (prefers-color-scheme: dark)');
const grab = (t) => Object.fromEntries([...t.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2].toLowerCase()]));
const L = grab(css.slice(0, darkAt));
const D = { ...L, ...grab(css.slice(darkAt)) };
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const tr = (r) => (Math.floor(r * 100) / 100).toFixed(2);
const sanity = [tr(ratio('#000000', '#ffffff')), ratio('#777777', '#ffffff').toFixed(3)];
console.log(`self-check: black/white ${sanity[0]} (21.00), #777/white ${sanity[1]} (4.478)`);

const sec = md.slice(md.indexOf('#### 7.4.2'), md.indexOf('#### 7.4.4'));
let tokens = 0, tokenDiffs = 0;
for (const m of sec.matchAll(/^\| `([a-z-]+)` \| `(#[0-9a-f]{6})` \| `(#[0-9a-f]{6})` \|/gm)) {
  tokens++;
  if (L[m[1]] !== m[2] || D[m[1]] !== m[3]) { tokenDiffs++; console.log(`TOKEN DIFF ${m[1]} doc ${m[2]} ${m[3]} file ${L[m[1]]} ${D[m[1]]}`); }
}
console.log(`7.4.2 tokens: ${tokens}, differing from tokens.css: ${tokenDiffs}`);

const resolve = (t, name) => (name.startsWith('#') ? name : t[name.replace(/^--color-/, '')]);
let rows = 0, bad = 0;
const listed = [];
for (const m of sec.matchAll(/^\| `([a-z-]+)` on `([a-z-]+)`([^|]*)\| ([^|]+)\| ([0-9.]+):1 \| ([0-9.]+) \| ([0-9.]+) \|/gm)) {
  rows++;
  const [, f, b, extra, use, min, l, d] = m;
  const rl = tr(ratio(resolve(L, f), resolve(L, b)));
  const rd = tr(ratio(resolve(D, f), resolve(D, b)));
  const diff = rl !== l || rd !== d;
  const below = +rl < +min || +rd < +min;
  if (diff || below) bad++;
  listed.push(`${f}|${b}`);
  console.log(`${diff ? 'DIFF' : 'ok  '} ${below ? 'BELOW' : '     '} ${f} on ${b}${extra.trim() ? ' ' + extra.trim() : ''} | min ${min} | doc ${l} ${d} | mine ${rl} ${rd} | ${use.trim().slice(0, 60)}`);
}
console.log(`7.4.3 rows parsed: ${rows}, differing or below minimum: ${bad}`);
const other = sec.split('\n').filter((l) => /^\| `/.test(l) && / on `/.test(l) && !/^\| `([a-z-]+)` on `([a-z-]+)`([^|]*)\| ([^|]+)\| ([0-9.]+):1 \| ([0-9.]+) \| ([0-9.]+) \|/.test(l));
if (other.length) console.log(`rows not parsed:\n${other.join('\n')}`);
if (process.env.PAIRS) {
  for (const p of process.env.PAIRS.split(',')) {
    const [f, b] = p.split('/');
    console.log(`${listed.includes(`${f}|${b}`) ? 'listed  ' : 'UNLISTED'} ${f} on ${b}: light ${tr(ratio(resolve(L, f), resolve(L, b)))} dark ${tr(ratio(resolve(D, f), resolve(D, b)))}`);
  }
}
