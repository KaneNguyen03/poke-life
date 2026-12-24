import { lines } from './analyze.mjs';

const rows = process.argv.slice(2).flatMap((f) => lines(f));
const groups = new Map();
for (const r of rows) {
  const k = `${r.label} ${r.stored} in ${r.browserLocale}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(r);
}
const med = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
for (const [k, rs] of groups) {
  const t = rs.map((r) => Math.round(r.text));
  const f = rs.map((r) => Math.round(r.fcp ?? NaN));
  console.log(
    `${k}: n=${rs.length} first frame with heading text ms: median ${med(t)} min ${Math.min(...t)} max ${Math.max(...t)} [${t.join(' ')}] | FCP median ${med(f)} [${f.join(' ')}] | lang at that frame: ${[...new Set(rs.map((r) => r.lang))].join(',')} | load ${Math.min(...rs.map((r) => r.load)).toFixed(2)}-${Math.max(...rs.map((r) => r.load)).toFixed(2)}`,
  );
}
