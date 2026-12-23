import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const VALUES = [
  'http://gw-fake.example.internal:8443/v1/tenant-fake-7731',
  'gw-fake.example.internal:8443',
  'gw-fake.example.internal',
  'fake-token-value-for-redaction-test-0001',
  '203.0.113.9',
  '2001:db8::9',
];
const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true, recursive: true }).map((e) => ({
        path: join(e.parentPath, e.name),
        file: e.isFile(),
      }))
    : [];
const report = (label, dir) => {
  const all = walk(dir);
  const files = all.filter((e) => e.file);
  let leaky = 0;
  let unreadable = 0;
  for (const f of files) {
    let t;
    try {
      t = readFileSync(f.path, 'utf8');
    } catch {
      unreadable++;
      continue;
    }
    if (VALUES.some((v) => t.includes(v))) leaky++;
  }
  const top = existsSync(dir) ? readdirSync(dir).join(',') : '-';
  return `${label}: entries=[${top}] files=${files.length} with-made-up-value=${leaky} unreadable=${unreadable}`;
};
const [store, tmp] = process.argv.slice(2);
console.log(`${report('store', store)} | ${report('tmpdir', tmp)}`);
