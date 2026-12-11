import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const [repoDir, supDir] = process.argv.slice(2);
const slugs = ['classic-salmon', 'spicy-tuna', 'tropical-shrimp', 'garden-tofu', 'teriyaki-chicken', 'salmon-tuna-duo', 'miso-soup', 'salted-edamame', 'gyoza', 'matcha-mochi'];
const widths = [192, 384, 768, 1024];
const expected = new Set(slugs.flatMap((s) => widths.map((w) => `${s}-${w}.webp`)));
const files = readdirSync(repoDir).sort();
const sha = (b) => createHash('sha256').update(b).digest('hex');
let bad = 0;
const extra = files.filter((f) => !expected.has(f));
const missing = [...expected].filter((f) => !files.includes(f));
console.log(`files ${files.length}, expected ${expected.size}, extra ${extra.length} ${extra.join(' ')}, missing ${missing.length} ${missing.join(' ')}`);
if (extra.length || missing.length) bad++;

function parse(buf) {
  const out = { riff: buf.toString('latin1', 0, 4), webp: buf.toString('latin1', 8, 12), riffSize: buf.readUInt32LE(4), chunks: [] };
  let p = 12;
  const end = 8 + out.riffSize;
  while (p + 8 <= end) {
    const id = buf.toString('latin1', p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    const data = buf.subarray(p + 8, p + 8 + size);
    const c = { id, size };
    if (id === 'VP8 ') {
      const sig = data.subarray(3, 6).toString('hex');
      c.sig = sig;
      c.w = data.readUInt16LE(6) & 0x3fff;
      c.h = data.readUInt16LE(8) & 0x3fff;
    } else if (id === 'VP8L') {
      const b = data.readUInt32LE(1);
      c.w = (b & 0x3fff) + 1;
      c.h = ((b >> 14) & 0x3fff) + 1;
    } else if (id === 'VP8X') {
      c.flags = data[0].toString(2).padStart(8, '0');
      c.w = 1 + data.readUIntLE(4, 3);
      c.h = 1 + data.readUIntLE(7, 3);
    }
    out.chunks.push(c);
    p += 8 + size + (size & 1);
  }
  out.trailing = buf.length - end;
  out.parsedTo = p;
  return out;
}

function printableRuns(buf, min = 6) {
  let n = 0, run = 0;
  for (const b of buf) {
    if (b >= 0x20 && b < 0x7f) { run++; } else { if (run >= min) n++; run = 0; }
  }
  if (run >= min) n++;
  return n;
}

let maxSize = 0;
for (const f of files) {
  const p = join(repoDir, f);
  const buf = readFileSync(p);
  const size = statSync(p).size;
  maxSize = Math.max(maxSize, size);
  const info = parse(buf);
  const m = /^(.+)-(\d+)\.webp$/.exec(f);
  const wantW = m ? Number(m[2]) : NaN;
  const img = info.chunks.find((c) => c.id === 'VP8 ' || c.id === 'VP8L');
  const ids = info.chunks.map((c) => c.id.trim()).join(',');
  let supSha = 'n/a';
  try { supSha = sha(readFileSync(join(supDir, f))); } catch { supSha = 'MISSING'; }
  const own = sha(buf);
  const problems = [];
  if (info.riff !== 'RIFF' || info.webp !== 'WEBP') problems.push('not RIFF/WEBP');
  if (own !== supSha) problems.push('sha differs from supplied');
  if (size > 200000) problems.push('over 200000');
  if (!img || img.w !== wantW || img.h !== wantW) problems.push(`pixel size ${img?.w}x${img?.h}`);
  if (info.chunks.some((c) => !['VP8 ', 'VP8L'].includes(c.id))) problems.push(`extra chunks ${ids}`);
  if (info.trailing !== 0) problems.push(`trailing ${info.trailing} bytes after RIFF`);
  if (info.parsedTo !== 8 + info.riffSize) problems.push('chunk walk did not end at RIFF end');
  if (problems.length) bad++;
  console.log(`${f}\t${size}\t${img?.id.trim()} ${img?.w}x${img?.h}\tchunks=${ids}\ttrailing=${info.trailing}\tprintable6+=${printableRuns(buf)}\tsha=${own.slice(0, 12)}\tsupplied=${supSha === own ? 'same' : supSha}\t${problems.length ? 'PROBLEM ' + problems.join('; ') : 'ok'}`);
}
console.log(`max size ${maxSize}; problems ${bad}`);
process.exit(bad ? 1 : 0);
