import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const svc = ['allure', 'docker', 'service'].join('-');
const link = `http://box.example:${4000 + 7013}/${svc}/projects/x/reports/5/index.html`;
const forms = { base64: Buffer.from(link).toString('base64'), percent: [...link].map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''), hex: Buffer.from(link).toString('hex') };
let n = 0;
for (const [name, enc] of Object.entries(forms))
  for (const frac of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    n++;
    const id = String(n).padStart(2, '0');
    const label = `stub straddle ${id}`;
    const head = Buffer.byteLength(`FAIL ${label} (got 1, want 0)\n     | `);
    const start = 125000 - Math.floor(enc.length * frac);
    const line = 'w '.repeat(Math.floor((start - head - 1) / 2)).padEnd(start - head - 1, 'w') + ' ' + enc + ' ' + 'w '.repeat(15000);
    writeFileSync(join(dir, `${id}.txt`), line + '\n');
    writeFileSync(join(dir, `${id}.label`), label);
    writeFileSync(join(dir, `${id}.kind`), `${name} link across byte 125000 (${Math.round(frac * 100)}% before it)`);
  }
console.log(`${n} inputs`);
