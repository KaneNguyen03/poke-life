import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const [listFile, repo] = process.argv.slice(2);
const mutants = JSON.parse(readFileSync(listFile, 'utf8'));
for (const m of mutants) {
  const path = `${repo}/${m.file}`;
  const original = readFileSync(path, 'utf8');
  if (!original.includes(m.from)) { console.log(`${m.name}\tNOT APPLIED`); continue; }
  writeFileSync(path, original.replace(m.from, m.to));
  try {
    const r = spawnSync(process.execPath, [`${repo}/scripts/guards/guards.test.mjs`], { cwd: repo, encoding: 'utf8' });
    const last = r.stdout.trim().split('\n').at(-1);
    const fails = r.stderr.split('\n').filter((l) => l.startsWith('FAIL')).map((l) => l.slice(5, 70));
    console.log(`${m.name}\texit=${r.status}\t${last}\t${r.status ? 'killed' : 'SURVIVED'}\t${fails.join(' | ')}`);
  } finally {
    writeFileSync(path, original);
  }
}
