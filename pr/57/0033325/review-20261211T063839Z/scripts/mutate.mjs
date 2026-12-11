import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { loadavg } from 'node:os';
import { pathToFileURL } from 'node:url';

const CLONE = '<scratch>/clone';
const [, , mutantsFile, outFile, only] = process.argv;
const mutants = (await import(pathToFileURL(mutantsFile).href)).default;
const rows = [];
for (const m of mutants) {
  if (only && m.id !== only) continue;
  while (loadavg()[0] > 6) spawnSync('sleep', ['20']);
  const abs = join(CLONE, m.file);
  const original = readFileSync(abs, 'utf8');
  const count = original.split(m.from).length - 1;
  if (count !== 1) {
    rows.push({ ...m, result: `NOT APPLIED (${count} matches)` });
    console.log(`${m.id}\tNOT APPLIED (${count} matches)\t${m.why}`);
    continue;
  }
  writeFileSync(abs, original.replace(m.from, m.to));
  try {
    const run = spawnSync(
      'node',
      ['--test', '--test-reporter=spec', 'eslint/module-boundaries.test.js', 'eslint/pure-packages.test.js'],
      { cwd: join(CLONE, 'packages/config'), encoding: 'utf8' },
    );
    const out = `${run.stdout}${run.stderr}`;
    const failed = [...new Set(out.split('\n').filter((l) => /^\s*✖ /.test(l)).map((l) => l.trim().replace(/ \([0-9.]+ms\)$/, '')))]
      .filter((l) => !/^✖ (valid|invalid|module-boundaries|pure-imports|the lint config|failing tests:)$/.test(l));
    const extra = [];
    if (m.alsoModuleTable) {
      const mt = spawnSync('node', ['scripts/guards/module-table.test.mjs'], { cwd: CLONE, encoding: 'utf8' });
      extra.push(`module-table.test exit ${mt.status}`);
      const g = spawnSync('node', ['scripts/guards/module-table.mjs'], { cwd: CLONE, encoding: 'utf8' });
      extra.push(`module-table exit ${g.status}`);
    }
    const result = run.status === 0 ? 'SURVIVED' : 'killed';
    rows.push({ ...m, result, exit: run.status, failed: failed.slice(0, 6), failedCount: failed.length, extra });
    console.log(`${m.id}\t${result}\texit ${run.status}\t${m.why}\t${failed.length} failing${failed[0] ? `, e.g. ${failed[0]}` : ''}${extra.length ? `\t${extra.join(', ')}` : ''}`);
  } finally {
    writeFileSync(abs, original);
  }
}
writeFileSync(outFile, JSON.stringify(rows, null, 2));
