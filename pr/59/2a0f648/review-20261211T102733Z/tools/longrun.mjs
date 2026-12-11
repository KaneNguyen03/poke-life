import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
const kw = ['prompt','http','adobe','xmp','exif','iccp','/home','/users','c:\\','gpt','midjourney','dall','stable','diffusion','openai','gemini','imagen','firefly','flux','comfy','photoshop','gimp','cwebp','libwebp','sharp','squoosh','claude','anthropic','gps','latitude','longitude','model','seed'];
let tot = 0;
for (const f of readdirSync(dir).sort()) {
  const b = readFileSync(join(dir, f));
  let run = 0, max = 0;
  for (const x of b) { if (x >= 0x20 && x < 0x7f) { run++; if (run > max) max = run; } else run = 0; }
  const low = b.toString('latin1').toLowerCase();
  const hits = kw.filter((k) => low.includes(k));
  tot += hits.length;
  console.log(`${f}\tlongest-printable-run=${max}\tkeyword-hits=${hits.length}${hits.length ? ' kinds:' + hits.length : ''}`);
}
console.log('total keyword hits', tot);
