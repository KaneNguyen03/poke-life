import { readFileSync } from 'node:fs';
const [themePath, svgPath] = process.argv.slice(2);
const css = readFileSync(themePath, 'utf8');
const svg = readFileSync(svgPath, 'utf8');
const ref = {};
for (const m of svg.matchAll(/<symbol id="i-([a-z-]+)"[^>]*>(.*?)<\/symbol>/g)) ref[m[1]] = m[2].replace(/"/g, "'");
const mine = {};
for (const m of css.matchAll(/\.icon-([a-z-]+) \{\s*--icon: url\("data:image\/svg\+xml,<svg ([^>]*)>(.*?)<\/svg>"\);/g)) mine[m[1]] = { attrs: m[2], body: m[3] };
const attrs = new Set(Object.values(mine).map((v) => v.attrs));
console.log('distinct root attrs in theme.css icons:', attrs.size, [...attrs]);
for (const name of [...new Set([...Object.keys(ref), ...Object.keys(mine)])].sort()) {
  const r = ref[name];
  const t = mine[name]?.body;
  const st = !t ? 'NOT IN theme.css' : !r ? 'NOT IN drawings.svg (own drawing)' : r === t ? 'identical' : `DIFFERS\n  ref: ${r}\n  css: ${t}`;
  console.log(`${name}: ${st}`);
}
