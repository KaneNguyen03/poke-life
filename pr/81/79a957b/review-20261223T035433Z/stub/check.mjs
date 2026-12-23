import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { forms } from './formlist.mjs';

const dest = process.argv[2];
const files = readdirSync(dest, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name));
const count = (buf, needle) => {
  if (!needle.length) return 0;
  let n = 0;
  let i = buf.indexOf(needle);
  while (i !== -1) {
    n++;
    i = buf.indexOf(needle, i + needle.length);
  }
  return n;
};
console.log(`stored files: ${files.map((f) => relative(dest, f)).join(' ')}`);
for (const f of forms(process.env)) {
  if (f.sink === 'name') {
    const hits = files.filter((p) => f.find.some((v) => relative(dest, p).includes(v))).length;
    console.log(`${f.id}\tstored file names holding it: ${hits}`);
    continue;
  }
  const per = [];
  for (const p of files) {
    if (f.file && !p.endsWith(f.file)) continue;
    const buf = readFileSync(p);
    let n;
    if (f.u16) n = count(buf, Buffer.from(f.u16, 'utf16le'));
    else if (f.whole) {
      const joined = buf.toString('utf8').replaceAll('\\n', '').replaceAll('\n', '');
      n = count(Buffer.from(joined), Buffer.from(f.whole));
    } else n = f.find.reduce((s, v) => s + count(buf, Buffer.from(v)), 0);
    per.push(`${relative(dest, p)}=${n}`);
  }
  console.log(`${f.id}\t${per.join(' ')}`);
}
