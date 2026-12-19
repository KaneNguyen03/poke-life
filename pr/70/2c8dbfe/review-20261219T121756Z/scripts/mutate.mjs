import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [tree, listFile, vitest] = process.argv.slice(2);
const mutants = JSON.parse(readFileSync(listFile, 'utf8'));
let killed = 0;
for (const m of mutants) {
  const file = join(tree, m.file);
  const before = readFileSync(file, 'utf8');
  const count = before.split(m.from).length - 1;
  if (count !== 1) {
    console.log(`SKIP ${m.id}: pattern found ${count} times in ${m.file}`);
    continue;
  }
  writeFileSync(file, before.replace(m.from, m.to));
  const r = spawnSync(process.execPath, [vitest, 'run', '--reporter=dot'], {
    cwd: join(tree, 'packages/domain'),
    encoding: 'utf8',
    timeout: 240000,
  });
  writeFileSync(file, before);
  const out = (r.stdout + r.stderr).split('\n');
  const tests = out.find((l) => /^\s+Tests\s/.test(l))?.trim() ?? '(no summary)';
  const status = r.status === 0 ? 'SURVIVED' : 'KILLED';
  if (r.status !== 0) killed++;
  console.log(`${status} ${m.id} (exit ${r.status}): ${m.what} | ${tests}`);
}
execFileSync('git', ['-C', tree, 'diff', '--exit-code', '--stat']);
console.log(`${killed}/${mutants.length} killed; tree restored`);
