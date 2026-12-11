import { readFileSync } from 'node:fs';

const [themePath, designPath, tokensPath] = process.argv.slice(2);
const css = readFileSync(themePath, 'utf8');

function block(src, startRe) {
  const m = startRe.exec(src);
  if (!m) return '';
  let i = src.indexOf('{', m.index) + 1;
  let depth = 1;
  const s = i;
  while (depth && i < src.length) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') depth--;
    i++;
  }
  return src.slice(s, i - 1);
}
function colours(text) {
  const out = {};
  for (const m of text.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toLowerCase();
  return out;
}
const light = colours(block(css, /@theme\s*\{/));
const darkMedia = block(css, /@media \(prefers-color-scheme: dark\)\s*\{/);
const dark = colours(darkMedia);

const tok = readFileSync(tokensPath, 'utf8');
const tLight = colours(block(tok, /:root\s*\{/));
const tDark = colours(block(tok, /@media \(prefers-color-scheme: dark\)\s*\{/));

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const l = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const trunc = (r) => Math.floor(r * 100) / 100;

const design = readFileSync(designPath, 'utf8');
const sec = design.slice(design.indexOf('#### 7.4.3'), design.indexOf('#### 7.4.4'));
const rows = [...sec.matchAll(/^\| `([a-z-]+)` on `([a-z-]+)` \| [^|]+ \| ([\d.]+):1 \| ([\d.]+) \| ([\d.]+) \|$/gm)];
console.log('pairs in §7.4.3:', rows.length);
let bad = 0;
for (const [, fg, bg, min, l, d] of rows) {
  for (const [mode, set, want] of [['light', light, l], ['dark', dark, d]]) {
    if (!set[fg] || !set[bg]) { console.log(`MISSING ${mode} ${fg}/${bg}`); bad++; continue; }
    const r = trunc(ratio(set[fg], set[bg]));
    const flag = r < Number(min) ? 'BELOW-MIN' : (r.toFixed(2) !== Number(want).toFixed(2) ? `DIFF(table ${want})` : 'ok');
    if (flag !== 'ok') bad++;
    console.log(`${mode.padEnd(5)} ${fg} on ${bg}: ${r.toFixed(2)} min ${min} ${flag}`);
  }
}
const names = ['canvas','surface','surface-muted','line','line-strong','ink','muted','brand','brand-strong','on-brand','brand-soft','accent','on-accent','accent-soft','accent-strong','highlight','danger','danger-soft','focus'];
console.log('\n19 tokens: light/dark present & equal to tokens.css');
for (const n of names) {
  const s = `${n}: light ${light[n]} (tokens ${tLight[n]}) dark ${dark[n]} (tokens ${tDark[n]})`;
  const ok = light[n] && dark[n] && light[n] === tLight[n] && dark[n] === tDark[n];
  if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'DIFF ') + s);
}
const extraL = Object.keys(light).filter((k) => !names.includes(k));
const extraD = Object.keys(dark).filter((k) => !names.includes(k));
console.log('extra light colour tokens:', extraL.map((k) => `${k}=${light[k]} (tokens ${tLight[k]})`).join(', '));
console.log('extra dark colour tokens:', extraD.join(', ') || 'none');
console.log('\nproblems:', bad);
