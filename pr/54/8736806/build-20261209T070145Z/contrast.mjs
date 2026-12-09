import { readFileSync } from 'node:fs';

const css = readFileSync(process.argv[2], 'utf8');
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const lightPart = css.slice(css.indexOf(':root {'), darkStart);
const darkPart = css.slice(darkStart);
const read = (text) =>
  Object.fromEntries(
    [...text.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]),
  );
const light = read(lightPart);
const dark = { ...light, ...read(darkPart) };

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const PAIRS = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const floor2 = (n) => (Math.floor(n * 100) / 100).toFixed(2);
let fail = 0;
const rows = [];
for (const [fg, bg, use, min] of PAIRS) {
  const l = ratio(light[fg], light[bg]);
  const d = ratio(dark[fg], dark[bg]);
  if (l < min || d < min) fail++;
  rows.push({ fg, bg, use, min, light: l, dark: d, lightHex: [light[fg], light[bg]], darkHex: [dark[fg], dark[bg]] });
}
if (process.argv.includes('--md')) {
  for (const r of rows)
    console.log(
      `| \`${r.fg}\` on \`${r.bg}\` | ${r.use} | ${r.min}:1 | ${floor2(r.light)} | ${floor2(r.dark)} |`,
    );
} else {
  for (const r of rows)
    console.log(
      `${r.fg} on ${r.bg}  light ${r.lightHex.join('/')} ${r.light.toFixed(4)}  dark ${r.darkHex.join('/')} ${r.dark.toFixed(4)}  min ${r.min}${r.light < r.min || r.dark < r.min ? '  FAIL' : ''}`,
    );
}
console.error(`${rows.length} pairs, ${fail} below the minimum`);
process.exit(fail ? 1 : 0);
