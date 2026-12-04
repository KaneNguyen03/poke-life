import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function featureNames(text) {
  const block = /^export const FEATURES = \{\n([\s\S]*?)\n\};$/m.exec(text);
  if (!block) throw new Error('no `export const FEATURES = { ... };` block');
  const names = new Set();
  for (const line of block[1].split('\n')) {
    const row = /^\s*(['"])(.+?)\1:\s*(['"])(.+?)\3,?$/.exec(line);
    if (!row) throw new Error(`a FEATURES row this check cannot read: ${line.trim()}`);
    names.add(row[4]);
  }
  return names;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [map, ...wanted] = process.argv.slice(2);
  let names;
  try {
    names = featureNames(readFileSync(map, 'utf8'));
  } catch (error) {
    console.error(`allure-run: cannot read the features in ${map}: ${error.message}`);
    process.exit(1);
  }
  const unknown = [...new Set(wanted)].filter((f) => !names.has(f));
  if (unknown.length) {
    console.error(
      `allure-run: --feature ${unknown.map((f) => JSON.stringify(f)).join(', ')} is not a value of FEATURES in ${map}.\n` +
        `  Known: ${[...names].join(', ')}.\n` +
        `  A PR whose scenario has no feature yet adds its row to that map first.`,
    );
    process.exit(1);
  }
}
