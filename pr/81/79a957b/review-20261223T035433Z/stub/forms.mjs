import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { forms } from './formlist.mjs';

const base = process.argv[2];
const out = join(base, 'out');
const review = [];
const err = [];
for (const f of forms(process.env)) {
  if (f.sink === 'raw-json') {
    process.stdout.write(`${f.line}\n`);
    continue;
  }
  if (f.sink === 'name') {
    writeFileSync(join(out, f.name), 'x\n');
    continue;
  }
  if (f.sink === 'binary') continue;
  const text = `${f.id} ${f.write}`;
  process.stdout.write(
    `${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } })}\n`,
  );
  err.push(text);
  review.push(text);
}
writeFileSync(join(out, 'review.md'), `${review.join('\n')}\n`);
process.stderr.write(`${err.join('\n')}\n`);
const bin = forms(process.env).filter((f) => f.sink === 'binary');
writeFileSync(join(out, 'probe.md'), Buffer.concat(bin.map((f) => f.bytes)));
