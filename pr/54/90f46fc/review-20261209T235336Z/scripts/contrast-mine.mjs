import { readFileSync } from 'node:fs';

const css = readFileSync(process.argv[2], 'utf8');
const darkAt = css.indexOf('@media (prefers-color-scheme: dark)');
const grab = (text) => {
  const out = {};
  for (const m of text.matchAll(/--(color-[a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)) out[m[1]] = m[2].toLowerCase();
  return out;
};
const light = grab(darkAt < 0 ? css : css.slice(0, darkAt));
const dark = { ...light, ...(darkAt < 0 ? {} : grab(css.slice(darkAt))) };

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const fg = (process.env.FG || 'ink muted brand brand-strong on-brand on-accent accent accent-strong danger focus line-strong line').split(' ');
const bg = (process.env.BG || 'canvas surface surface-muted brand brand-strong brand-soft accent accent-soft highlight danger-soft line').split(' ');
const trunc = (r) => Math.floor(r * 100) / 100;

for (const [name, t] of [['light', light], ['dark', dark]]) {
  console.log(`\n== ${name}`);
  console.log(['fg \\ bg', ...bg].join('\t'));
  for (const f of fg) {
    const row = [f];
    for (const b of bg) {
      const A = t[`color-${f}`], B = t[`color-${b}`];
      row.push(A && B ? trunc(ratio(A, B)).toFixed(2) : '-');
    }
    console.log(row.join('\t'));
  }
}
if (process.env.PAIRS) {
  for (const line of readFileSync(process.env.PAIRS, 'utf8').split('\n').filter(Boolean)) {
    const [mode, f, b] = line.split(/\s+/);
    const t = mode === 'dark' ? dark : light;
    const A = f.startsWith('#') ? f : t[`color-${f}`];
    const B = b.startsWith('#') ? b : t[`color-${b}`];
    console.log(`${mode}\t${f}\t${b}\t${A}\t${B}\t${ratio(A, B).toFixed(4)}\t${trunc(ratio(A, B)).toFixed(2)}`);
  }
}
