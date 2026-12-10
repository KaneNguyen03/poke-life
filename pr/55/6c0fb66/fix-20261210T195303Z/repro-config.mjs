import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const repo = process.argv[2];
const require = createRequire(join(repo, 'package.json'));
const { minimatch } = require('minimatch');
const yamlText = readFileSync(join(repo, '.coderabbit.yaml'), 'utf8');
const files = execSync('git ls-files', { cwd: repo, encoding: 'utf8' }).trim().split('\n');

const filters = [...yamlText.matchAll(/^\s+- '(![^']+)'$/gm)].map((m) => m[1]);
const paths = [...yamlText.matchAll(/^\s+- path: '([^']+)'$/gm)].map((m) => m[1]);
const excluded = (f) => filters.some((g) => minimatch(f, g.slice(1), { dot: true }));
const under = (f) => paths.filter((g) => minimatch(f, g, { dot: true }));

const show = (label, list) => {
  console.log(`${label}:`);
  for (const f of list) console.log(`  ${f}  excluded=${excluded(f)}  instructions=[${under(f).join(' | ')}]`);
};

show('S1 migration SQL', files.filter((f) => f.endsWith('migration.sql')));
show(
  'S3 files with no code-comment rule',
  files.filter((f) => /\.(css|prisma|html|toml|sql)$/.test(f) && !f.startsWith('docs/')),
);
show('S2 controllers', files.filter((f) => f.endsWith('.controller.ts')));
const ownerLine = yamlText.split('\n').findIndex((l) => l.includes('where: { id, userId }'));
let section = '';
for (const [i, l] of yamlText.split('\n').entries()) {
  const m = /^\s+- path: '([^']+)'$/.exec(l);
  if (m) section = m[1];
  if (i === ownerLine) console.log(`S2 ownership bullet sits under: ${section}`);
}
console.log(`S2 controllers holding a "where": ${execSync("grep -l 'where' apps/api/src/modules/*/*.controller.ts || true", { cwd: repo, encoding: 'utf8', shell: '/bin/bash' }).trim() || 'none'}`);
console.log(`S2 services scoping by userId: ${execSync("grep -ln 'userId: actor.userId' apps/api/src/modules/*/*.ts || true", { cwd: repo, encoding: 'utf8', shell: '/bin/bash' }).trim().split('\n').join(', ')}`);
show('N3 domain instruction also covers', files.filter((f) => f.startsWith('packages/domain/') && !f.startsWith('packages/domain/src/')));
show('N3 API files outside modules and common', files.filter((f) => /^apps\/api\/src\/[^/]+\.ts$/.test(f)));
console.log(`N2 allow_author_approval set: ${/allow_author_approval/.test(yamlText)}`);
