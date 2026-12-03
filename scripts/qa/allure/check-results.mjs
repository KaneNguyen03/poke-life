import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [dir, ...suites] = process.argv.slice(2);
const empty = suites.filter(
  (suite) => !readdirSync(join(dir, suite)).some((f) => f.endsWith('-result.json')),
);
if (empty.length)
  throw new Error(
    `No Allure results from ${empty.join(', ')}: a --reporter on the command line replaces the config's reporters; nothing uploaded`,
  );
if (suites.length) process.exit(0);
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
