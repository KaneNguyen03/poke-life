import { readFileSync } from 'node:fs';

const css = readFileSync(process.argv[2], 'utf8');
const block = (opening) => {
  const start = css.indexOf(opening);
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(css.indexOf('{', start) + 1, i);
  }
  throw new Error(opening);
};
const read = (text) =>
  new Map([...text.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]));
const rootStart = css.indexOf(':root');
const light = read(block(':root'));
const darkOnly = read(block('@media (prefers-color-scheme: dark)'));
const dark = new Map([...light, ...darkOnly]);

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => lin(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.floor(((x + 0.05) / (y + 0.05)) * 100) / 100;
};

const known = [
  ['ink', 'canvas', 14.79, 15.84],
  ['brand', 'canvas', 4.53, 6.83],
  ['brand', 'surface', 4.92, 6.15],
  ['line-strong', 'brand-soft', 3.13, 3.24],
];
for (const [f, b, l, d] of known) {
  if (ratio(light.get(f), light.get(b)) !== l || ratio(dark.get(f), dark.get(b)) !== d)
    throw new Error(`self-check ${f} on ${b}`);
}
console.log('self-check against §7.4.3 rows: ok');
console.log(`rootStart ${rootStart}; dark redefines food: ${[...darkOnly.keys()].filter((k) => k.startsWith('food')).join(' ')}`);

const row = (label, fg, bg) => console.log(`${label}: ${fg} on ${bg} = ${ratio(fg, bg)}`);
for (const ground of ['canvas', 'surface']) {
  row(`light food-outline on ${ground}`, light.get('food-outline'), light.get(ground));
  row(`dark food-outline on ${ground}`, dark.get('food-outline'), dark.get(ground));
  row(`light food-salmon on ${ground}`, light.get('food-salmon'), light.get(ground));
  row(`dark food-salmon on ${ground}`, dark.get('food-salmon'), dark.get(ground));
  row(`light food-greens-light on ${ground}`, light.get('food-greens-light'), light.get(ground));
  row(`dark food-greens-light on ${ground}`, dark.get('food-greens-light'), dark.get(ground));
  row(`light brand on dark ${ground}`, light.get('brand'), dark.get(ground));
  row(`ink on ${ground} (light)`, light.get('ink'), light.get(ground));
  row(`ink on ${ground} (dark)`, dark.get('ink'), dark.get(ground));
}
row('salmon-fat on salmon', light.get('food-salmon-fat'), light.get('food-salmon'));
row('food-outline on salmon', light.get('food-outline'), light.get('food-salmon'));
row('food-outline on greens-light', light.get('food-outline'), light.get('food-greens-light'));

const oldLightBrandPairs = [
  ['brand', 'canvas'],
  ['brand', 'surface'],
  ['brand', 'brand-soft'],
  ['brand', 'surface-muted'],
  ['brand', 'highlight'],
  ['on-brand', 'brand'],
];
for (const mutant of ['#9d3a19', '#a93e1b', '#b0401c']) {
  const lp = oldLightBrandPairs.map(([f, b]) => {
    const fg = f === 'brand' ? mutant : light.get(f);
    const bgc = b === 'brand' ? mutant : light.get(b);
    return `${f}/${b} ${ratio(fg, bgc)}`;
  });
  console.log(`mutant light brand ${mutant}: on dark canvas ${ratio(mutant, dark.get('canvas'))}, on dark surface ${ratio(mutant, dark.get('surface'))}; light pairs ${lp.join(', ')}`);
}
for (const mutant of ['#b39a88', '#a8907d']) {
  console.log(`mutant food-outline ${mutant}: on canvas ${ratio(mutant, light.get('canvas'))}, on surface ${ratio(mutant, light.get('surface'))}`);
}
