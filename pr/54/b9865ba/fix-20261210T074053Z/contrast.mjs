import { readFileSync } from 'node:fs';

const [tokensPath, designPath] = process.argv.slice(2);
const css = readFileSync(tokensPath, 'utf8');
const darkAt = css.indexOf('@media (prefers-color-scheme: dark)');
const read = (s) => Object.fromEntries([...s.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]));
const light = read(css.slice(0, darkAt));
const dark = { ...light, ...read(css.slice(darkAt)) };

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.floor(((x + 0.05) / (y + 0.05)) * 100) / 100;
};

const md = readFileSync(designPath, 'utf8');
const sec = md.slice(md.indexOf('#### 7.4.3'), md.indexOf('#### 7.4.4'));
const rows = [...sec.matchAll(/^\| `([a-z-]+)` on `([a-z-]+)` \| [^|]+\| (\d(?:\.\d)?):1 \| ([\d.]+) \| ([\d.]+) \|$/gm)];
let bad = 0;
for (const [, fg, bg, min, l, d] of rows) {
  for (const [scheme, t, stated] of [['light', light, l], ['dark', dark, d]]) {
    if (!t[fg] || !t[bg]) { console.log(`MISSING ${scheme} ${fg} on ${bg}`); bad++; continue; }
    const r = ratio(t[fg], t[bg]);
    const ok = r === Number(stated) && r >= Number(min);
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'BAD '} ${scheme.padEnd(5)} ${fg} on ${bg}: computed ${r.toFixed(2)} stated ${stated} min ${min}`);
  }
}
console.log(`limits: dark line-strong on highlight ${ratio(dark['line-strong'], dark.highlight)}; dark brand on food-plate ${ratio(dark.brand, dark['food-plate'])}; dark brand on brand-soft ${ratio(dark.brand, dark['brand-soft'])}`);
console.log(`${rows.length} rows, ${bad} problems`);
process.exit(bad ? 1 : 0);
