import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const files = readdirSync(dir);
let bytes = 0;
let cases = 0;
for (const file of files) {
  bytes += statSync(join(dir, file)).size;
  if (!file.endsWith('-result.json')) continue;
  const result = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  for (const name of ['feature', 'story'])
    if (!result.labels?.some((l) => l.name === name && l.value))
      throw new Error(`${file}: missing ${name} label`);
  cases++;
}
if (!cases) throw new Error('No Allure cases generated; nothing uploaded');
if (bytes >= 150 * 1024 * 1024) throw new Error('Upload must be under 150 MiB; nothing uploaded');
console.log(
  `allure-run: ${cases} cases, ${files.length} files, ${bytes} bytes (${(bytes / 1048576).toFixed(2)} MiB)`,
);
