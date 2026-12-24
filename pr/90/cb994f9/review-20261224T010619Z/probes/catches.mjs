import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [clone, listFile] = process.argv.slice(2);
const names = readFileSync(listFile, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l.includes('SuggestPanel.test.tsx'));
const lines = names.map((n) => `FAIL  ${n}`);
const prefixed = names.map((n) => ` FAIL  ${n.replace(/^.*?SuggestPanel\.test\.tsx/, 'src/features/ai-suggest/SuggestPanel.test.tsx')}`);
console.log(`${names.length} tests in the file`);
const dir = join(clone, 'evals/planted/cases');
for (const id of readdirSync(dir).filter((d) => /^p8[57]-suggest/.test(d)).sort()) {
  const c = JSON.parse(readFileSync(join(dir, id, 'case.json'), 'utf8'));
  const re = new RegExp(c.check.catches, 'im');
  const hits = prefixed.filter((l) => re.test(l));
  console.log(`${id}: ${hits.length} of ${prefixed.length} FAIL lines match${hits.length === 1 ? ': ' + hits[0].replace(/^.*> the suggestions panel > /, '').slice(0, 60) + ' … ' + hits[0].slice(-22) : ''}`);
}
void lines;
