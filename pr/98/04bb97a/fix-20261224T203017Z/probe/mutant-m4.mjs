import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const file = '.claude/hooks/guard.mjs';
const orig = readFileSync(file, 'utf8');
const M = [
  ['M4 ENVIRON_FILE pid digits only', '/^(\\d*<)?\\/proc\\/[^/]+\\/environ$/', '/^(\\d*<)?\\/proc\\/\\d+\\/environ$/'],
];
for (const [name, from, to] of M) {
  if (!orig.includes(from)) { console.log(`${name}: PATTERN NOT FOUND`); continue; }
  writeFileSync(file, orig.replace(from, to));
  const r = spawnSync('node', ['.claude/hooks/guard.test.mjs'], { encoding: 'utf8', timeout: 120000 });
  const fails = (r.stdout + r.stderr).split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5, 60));
  const why = (r.stdout + r.stderr).split('\n').find((l) => /^(not refused|refused by|let through|null !==|'env-dump' !==)/.test(l)) ?? '';
  console.log(`${name}: exit ${r.status} ${r.status === 0 ? 'SURVIVED' : 'killed'}${fails.length ? ' | ' + fails.join('; ') : ''}${why ? ' | ' + why.slice(0, 90) : ''}`);
}
writeFileSync(file, orig);
