import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repo = process.argv[2];
const target = join(repo, 'scripts/guards/module-table.mjs');
const original = readFileSync(target, 'utf8');

const mutants = {
  G10: [
    'else if (JSON.stringify(doc) !== JSON.stringify(row))',
    'else if (JSON.stringify(doc.slice(0, 4)) !== JSON.stringify(row.slice(0, 4)))',
  ],
  G12: [
    "    probe(rule, common, '@poke-life/domain') ? 'yes' : 'no',\n  ]);",
    "    'no',\n  ]);",
  ],
  G6: ["existsSync(join(modulesDir, from)) ? 'yes' : 'no',", "'yes',"],
  G2: [
    '  for (const name of have.keys())\n    if (!want.has(name)) problems.push(`${name}: in ${DOC}, not in the lint rule`);\n',
    '',
  ],
};

const run = (file) => spawnSync(process.execPath, [file], { cwd: repo, encoding: 'utf8' });
try {
  for (const [id, [from, to]] of Object.entries(mutants)) {
    if (original.split(from).length !== 2) throw new Error(`${id}: pattern not found once`);
    writeFileSync(target, original.replace(from, to));
    const test = run(join(repo, 'scripts/guards/module-table.test.mjs'));
    const guard = run(target);
    const failing = test.stdout
      .split('\n')
      .filter((l) => l.startsWith('✖') && !l.includes('failing tests'))
      .map((l) => l.replace(/ \(\d+(\.\d+)?ms\)$/, ''));
    console.log(
      `${id}: self-test exit ${test.status} (${test.status === 0 ? 'SURVIVED' : 'KILLED'}), guard on the real page exit ${guard.status}`,
    );
    for (const l of [...new Set(failing)]) console.log(`    ${l}`);
  }
} finally {
  writeFileSync(target, original);
}
