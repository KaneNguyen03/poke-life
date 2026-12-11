import { readFileSync } from 'node:fs';
const r = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const strip = (text) => text.replace(/^https?:\/\/[^/]+/, '');
const allowed = new Set(['Fraunces', 'Be Vietnam Pro', 'Be Vietnam Pro Medium', 'Be Vietnam Pro SemiBold']);
console.log('requests to origins other than the web app:', r.requestOrigins.filter((o) => o !== new URL(r.origin).origin));
console.log('font requests:', r.fontRequests.map(strip));
console.log('font requests off the app origin or outside /fonts/:', r.fontRequestsOffOrigin.length);
for (const [key, value] of Object.entries(r.fonts)) {
  const other = Object.keys(value.wholePage).filter((family) => !allowed.has(family));
  console.log(`${key}: h1 ${JSON.stringify(value.h1)} | main p ${JSON.stringify(value.bodyText)} | whole page ${JSON.stringify(value.wholePage)} | other families ${JSON.stringify(other)}`);
}
for (const [key, focused] of Object.entries(r.focus)) {
  console.log(`tab ${key}:`);
  for (const f of focused) console.log(`  ${f.skipLink ? 'skip link' : 'header'} ${f.tag} "${f.name}" focus-visible=${f.focusVisible} outline=${f.outline}`);
}
for (const [key, controls] of Object.entries(r.sizes)) {
  console.log(`sizes ${key}:`);
  for (const c of controls) console.log(`  "${c.name}" ${c.width} x ${c.height} ${c.width >= 44 && c.height >= 44 ? 'ok' : 'UNDER 44'}`);
}
console.log('demo POST status:', r.demoStatus);
console.log('order:', JSON.stringify(r.order, null, 1));
console.log('captures:', r.captures.length);
console.log('errors:', r.errors);
