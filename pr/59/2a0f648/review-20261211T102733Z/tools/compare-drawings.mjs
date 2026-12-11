import { readFileSync } from 'node:fs';

const [refPath, dumpPath] = process.argv.slice(2);
const ref = readFileSync(refPath, 'utf8');
const dump = JSON.parse(readFileSync(dumpPath, 'utf8'));
const SHORT = { 'mixed-greens': 'greens', 'teriyaki-chicken': 'chicken', 'seaweed-salad': 'seaweed', 'pickled-ginger': 'ginger', 'spicy-mayo': 'mayo', 'crispy-onion': 'onion', 'tempura-flakes': 'tempura' };
const SLUGS = ['rice', 'brown-rice', 'mixed-greens', 'salmon', 'tuna', 'shrimp', 'tofu', 'teriyaki-chicken', 'edamame', 'avocado', 'cucumber', 'mango', 'seaweed-salad', 'pickled-ginger', 'shoyu', 'spicy-mayo', 'ponzu', 'crispy-onion', 'sesame', 'tempura-flakes'];

const styleRules = {};
for (const m of ref.matchAll(/\.([a-z-]+) \{ (fill|stroke): ([^;]+); \}/g)) styleRules[m[1]] = [m[2], m[3]];

function attrs(s) {
  const a = {};
  for (const m of s.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)) a[m[1]] = m[2];
  return a;
}
function elements(body) {
  return [...body.matchAll(/<(path|circle|ellipse|rect|line|polyline|polygon|g)\b([^>]*?)\/?>/g)].map((m) => ({ tag: m[1], a: attrs(m[2]) }));
}
function refPaint(el) {
  const out = { ...el.a };
  if (out.class) {
    for (const c of out.class.split(' ')) {
      const r = styleRules[c];
      if (!r) out['UNKNOWN-REF-CLASS'] = c;
      else out[r[0]] = r[1];
    }
    delete out.class;
  }
  return out;
}
function tsxPaint(el) {
  const out = { ...el.a };
  if (out.class) {
    for (const c of out.class.split(' ')) {
      let m;
      if (c === 'fill-current') out.fill = 'currentColor';
      else if ((m = /^(fill|stroke)-(.+)$/.exec(c))) out[m[1]] = `var(--color-${m[2]})`;
      else out['UNKNOWN-TSX-CLASS'] = c;
    }
    delete out.class;
  }
  return out;
}
const norm = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));

let identical = 0;
for (const slug of SLUGS) {
  const id = `ing-${SHORT[slug] ?? slug}`;
  const sm = new RegExp(`<symbol id="${id}"([^>]*)>(.*?)</symbol>`, 's').exec(ref);
  const html = dump[slug].plain;
  const svg = /<svg([^>]*)>(.*)<\/svg>/s.exec(html);
  const symA = attrs(sm[1]);
  const svgA = attrs(svg[1]);
  const diffs = [];
  for (const k of ['viewBox', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) {
    if (symA[k] !== svgA[k]) diffs.push(`root ${k}: ref ${symA[k]} vs app ${svgA[k]}`);
  }
  const r = elements(sm[2]).map((e) => ({ tag: e.tag, a: refPaint(e) }));
  const t = elements(svg[2]).map((e) => ({ tag: e.tag, a: tsxPaint(e) }));
  if (r.length !== t.length) diffs.push(`element count ref ${r.length} vs app ${t.length}`);
  for (let i = 0; i < Math.max(r.length, t.length); i++) {
    const x = r[i], y = t[i];
    if (!x || !y) { diffs.push(`element ${i} missing on one side`); continue; }
    if (x.tag !== y.tag || norm(x.a) !== norm(y.a)) diffs.push(`element ${i}: ref ${x.tag} ${norm(x.a)} vs app ${y.tag} ${norm(y.a)}`);
  }
  const fills = new Set(t.flatMap((e) => [e.a.fill, e.a.stroke]).filter(Boolean));
  if (diffs.length === 0) identical++;
  console.log(`${slug} (${id}): ${r.length} elements, ${diffs.length === 0 ? 'IDENTICAL' : 'DIFFERS'}; paints ${[...fills].sort().join(' ')}`);
  for (const d of diffs) console.log('   ' + d);
}
console.log(`identical ${identical}/20`);
const span = (h) => /<span([^>]*)>/.exec(h)[1];
for (const slug of ['yuzu-kosho', 'constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', '']) {
  const h = dump[slug].plain, ht = dump[slug].tinted;
  const same = h === dump['yuzu-kosho'].plain && ht === dump['yuzu-kosho'].tinted;
  console.log(`fallback check ${JSON.stringify(slug)}: aria-hidden=${/aria-hidden="true"/.test(span(h))} sameAsUnknown=${same} tint=${/background:([^"]*)/.exec(ht)?.[1]}`);
}
for (const slug of SLUGS) {
  const ht = dump[slug].tinted;
  console.log(`tint ${slug}: ${/background:([^"]*)/.exec(ht)?.[1]} aria-hidden=${/aria-hidden="true"/.test(span(dump[slug].plain))}`);
}
