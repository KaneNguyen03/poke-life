#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RULE = 'packages/config/eslint/module-boundaries.js';
export const DOC = 'docs/architecture.md';
export const HEADING = '### API module edges';
export const HEADER = [
  'Module',
  'Kind',
  'Built on main',
  'May import',
  'May import @poke-life/domain',
];

const API = '/repo/apps/api';
const ROOT = `${API}/src`;

export async function loadRule(source) {
  const exported = `${source}\nexport { EDGES, INFRA, DOMAIN_USERS };\n`;
  return import(`data:text/javascript;base64,${Buffer.from(exported).toString('base64')}`);
}

function probe(rule, filename, specifier) {
  const reports = [];
  const handlers = rule.create({
    filename,
    options: [{ root: API }],
    report: (r) => reports.push(r),
  });
  handlers.ImportDeclaration?.({ source: { type: 'Literal', value: specifier } });
  return reports.length === 0;
}

export async function expectedRows(source, modulesDir) {
  const { moduleBoundaries: rule, EDGES, INFRA } = await loadRule(source);
  const names = [...INFRA, ...Object.keys(EDGES)];
  const list = (xs) => (xs.length ? xs.map((x) => `\`${x}\``).join(', ') : 'none');
  const rows = names.map((from) => {
    const file = `${ROOT}/modules/${from}/x.ts`;
    const targets = names.filter((to) => to !== from && probe(rule, file, `../${to}/x.js`));
    return [
      `\`${from}\``,
      INFRA.includes(from) ? 'infrastructure' : 'product',
      existsSync(join(modulesDir, from)) ? 'yes' : 'no',
      list(targets),
      probe(rule, file, '@poke-life/domain') ? 'yes' : 'no',
    ];
  });
  const common = `${ROOT}/common/x.ts`;
  rows.push([
    '`src/common`',
    'shared ports',
    existsSync(join(modulesDir, '..', 'common')) ? 'yes' : 'no',
    list(names.filter((to) => probe(rule, common, `../modules/${to}/x.js`))),
    probe(rule, common, '@poke-life/domain') ? 'yes' : 'no',
  ]);
  return rows;
}

export function documentedRows(markdown) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((l) => l.trim() === HEADING);
  if (start < 0) return undefined;
  const table = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/.test(line)) break;
    if (line.trim().startsWith('|')) table.push(line.trim());
    else if (table.length) break;
  }
  return table
    .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
    .map((l) =>
      l
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim()),
    );
}

export function compare(expected, documented) {
  if (!documented) return [`${DOC} has no "${HEADING}" section with a table`];
  const [header, ...rows] = documented;
  const problems = [];
  if (JSON.stringify(header) !== JSON.stringify(HEADER))
    problems.push(`header is ${JSON.stringify(header)}, expected ${JSON.stringify(HEADER)}`);
  const want = new Map(expected.map((r) => [r[0], r]));
  const have = new Map(rows.map((r) => [r[0], r]));
  for (const [name, row] of want) {
    const doc = have.get(name);
    if (!doc) problems.push(`${name}: in the lint rule, missing from ${DOC}`);
    else if (JSON.stringify(doc) !== JSON.stringify(row))
      problems.push(
        `${name}: ${DOC} says | ${doc.join(' | ')} |, the lint rule says | ${row.join(' | ')} |`,
      );
  }
  for (const name of have.keys())
    if (!want.has(name)) problems.push(`${name}: in ${DOC}, not in the lint rule`);
  if (!problems.length && rows.map((r) => r[0]).join() !== expected.map((r) => r[0]).join())
    problems.push(`rows are not in the lint rule's order: ${expected.map((r) => r[0]).join(', ')}`);
  return problems;
}

export function render(rows) {
  return [HEADER, HEADER.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
}

async function main() {
  const repo = resolve(
    process.env.GUARDS_REPO ?? join(dirname(fileURLToPath(import.meta.url)), '../..'),
  );
  const expected = await expectedRows(
    readFileSync(join(repo, RULE), 'utf8'),
    join(repo, 'apps/api/src/modules'),
  );
  if (process.argv.includes('--print')) {
    console.log(render(expected));
    return;
  }
  const problems = compare(expected, documentedRows(readFileSync(join(repo, DOC), 'utf8')));
  for (const p of problems) console.log(`FAIL ${p}`);
  if (problems.length) {
    console.log(`\nThe table under "${HEADING}" in ${DOC} must match ${RULE}. Expected:\n`);
    console.log(render(expected));
    process.exit(1);
  }
  console.log(`OK ${DOC} "${HEADING}" matches ${RULE} (${expected.length} rows)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
