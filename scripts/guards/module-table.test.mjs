import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DOC,
  HEADING,
  RULE,
  compare,
  documentedRows,
  expectedRows,
  render,
} from './module-table.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const modules = join(repo, 'apps/api/src/modules');
const source = readFileSync(join(repo, RULE), 'utf8');

const doc = (rows) => `# Architecture\n\n${HEADING}\n\n${render(rows)}\n\nAfter the table.\n`;
const withEdge = (src) =>
  src.replace("orders: ['catalog', 'demo']", "orders: ['catalog', 'demo', 'users']");

const withDomainUser = (src) =>
  src.replace(
    "const DOMAIN_USERS = ['catalog', 'orders', 'ai'];",
    "const DOMAIN_USERS = ['catalog', 'orders', 'ai', 'stats'];",
  );
const commonMayUseDomain = (src) =>
  src.replace(
    'if (from === undefined || !DOMAIN_USERS.includes(from))',
    'if (from !== undefined && !DOMAIN_USERS.includes(from))',
  );

const commonMayUseModules = (src) =>
  src.replace("report('common', { to: target.module });", 'return;');

function fixtureModules(built) {
  const dir = mkdtempSync(join(tmpdir(), 'module-table-modules-'));
  for (const name of built) mkdirSync(join(dir, 'src/modules', name), { recursive: true });
  mkdirSync(join(dir, 'src/common'), { recursive: true });
  return { modulesDir: join(dir, 'src/modules'), remove: () => rmSync(dir, { recursive: true }) };
}

test('the rule as it is reads back as its own table', async () => {
  const rows = await expectedRows(source, modules);
  assert.deepEqual(compare(rows, documentedRows(doc(rows))), []);
  const orders = rows.find((r) => r[0] === '`orders`');
  assert.equal(orders?.[3], '`config`, `prisma`, `logger`, `http`, `demo`, `catalog`');
  assert.equal(orders?.[4], 'yes');
});

test('every column of a built row, an unbuilt row and src/common is pinned', async () => {
  const fixture = fixtureModules(['orders']);
  try {
    const rows = await expectedRows(source, fixture.modulesDir);
    const row = (name) => rows.find((r) => r[0] === name);
    assert.deepEqual(row('`orders`'), [
      '`orders`',
      'product',
      'yes',
      '`config`, `prisma`, `logger`, `http`, `demo`, `catalog`',
      'yes',
    ]);
    assert.deepEqual(row('`chat`'), [
      '`chat`',
      'product',
      'no',
      '`config`, `prisma`, `logger`, `http`, `demo`, `realtime`',
      'no',
    ]);
    assert.deepEqual(rows.at(-1), ['`src/common`', 'shared ports', 'yes', 'none', 'no']);
  } finally {
    fixture.remove();
  }
});

test('src/common allowed @poke-life/domain in the rule only fails on its row', async () => {
  const documented = documentedRows(doc(await expectedRows(source, modules)));
  assert.notEqual(commonMayUseDomain(source), source);
  const problems = compare(await expectedRows(commonMayUseDomain(source), modules), documented);
  assert.equal(problems.length, 1);
  assert.match(problems[0] ?? '', /^`src\/common`: .* the lint rule says .* \| none \| yes \|$/);
});

test('src/common allowed every module in the rule only fails on its row', async () => {
  const documented = documentedRows(doc(await expectedRows(source, modules)));
  assert.notEqual(commonMayUseModules(source), source);
  const problems = compare(await expectedRows(commonMayUseModules(source), modules), documented);
  assert.equal(problems.length, 1);
  assert.match(
    problems[0] ?? '',
    /^`src\/common`: .* the lint rule says \| `src\/common` \| shared ports \| yes \| `config`, `prisma`, `logger`, `http`, `auth`, `users`, `demo`, `catalog`, `orders`, `payments`, `realtime`, `chat`, `stats`, `ai`, `ops` \| no \|$/,
  );
});

test('#57 N3: the guard gives the rule its root, so a rule that guesses none reads back the same', async () => {
  const rootOnly = source.replace(' ?? apiRoot(context.filename)', '');
  assert.notEqual(rootOnly, source);
  assert.deepEqual(await expectedRows(rootOnly, modules), await expectedRows(source, modules));
});

test('a module added to DOMAIN_USERS and not to the document fails on that row', async () => {
  const documented = documentedRows(doc(await expectedRows(source, modules)));
  assert.notEqual(withDomainUser(source), source);
  const problems = compare(await expectedRows(withDomainUser(source), modules), documented);
  assert.equal(problems.length, 1);
  assert.match(problems[0] ?? '', /^`stats`: .* \| no \|, the lint rule says .* \| yes \|$/);
});

test('an edge added to EDGES and not to the document fails on that row', async () => {
  const documented = documentedRows(doc(await expectedRows(source, modules)));
  assert.notEqual(withEdge(source), source);
  const problems = compare(await expectedRows(withEdge(source), modules), documented);
  assert.equal(problems.length, 1);
  assert.match(problems[0] ?? '', /^`orders`: .* the lint rule says .*`http`, `users`, `demo`/);
});

test('an edge added to the document and not to EDGES fails on that row', async () => {
  const rows = await expectedRows(source, modules);
  const edited = rows.map((r) =>
    r[0] === '`stats`' ? [r[0], r[1], r[2], `${r[3]}, \`orders\``, r[4]] : r,
  );
  const problems = compare(rows, documentedRows(doc(edited)));
  assert.equal(problems.length, 1);
  assert.match(problems[0] ?? '', /^`stats`: /);
});

test('a change to how the rule decides, with EDGES untouched, fails', async () => {
  const documented = documentedRows(doc(await expectedRows(source, modules)));
  const looser = source.replace(
    "if (INFRA.includes(from)) return to === 'config';",
    'if (INFRA.includes(from)) return true;',
  );
  assert.notEqual(looser, source);
  const problems = compare(await expectedRows(looser, modules), documented);
  assert.deepEqual(
    problems.map((p) => p.split(':')[0]),
    ['`config`', '`prisma`', '`logger`', '`http`'],
  );
});

test('a missing row, an extra row, a wrong order, a wrong header or no section fails', async () => {
  const rows = await expectedRows(source, modules);
  assert.match(compare(rows, documentedRows(doc(rows.slice(1))))[0] ?? '', /missing from/);
  assert.match(
    compare(
      rows,
      documentedRows(doc([...rows, ['`mystery`', 'product', 'no', 'none', 'no']])),
    )[0] ?? '',
    /^`mystery`: in docs\/architecture\.md, not in the lint rule$/,
  );
  assert.match(compare(rows, documentedRows(doc([...rows].reverse())))[0] ?? '', /order/);
  assert.match(
    compare(rows, documentedRows(doc(rows).replace('| Kind |', '| Type |')))[0] ?? '',
    /header/,
  );
  assert.match(
    compare(rows, documentedRows('# Architecture\n'))[0] ?? '',
    /no "### API module edges"/,
  );
});

test('the CLI exits 0 on a matching document and 1 when EDGES gains an edge', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'module-table-'));
  try {
    mkdirSync(join(dir, dirname(RULE)), { recursive: true });
    mkdirSync(join(dir, 'docs'));
    mkdirSync(join(dir, 'apps/api/src/modules'), { recursive: true });
    writeFileSync(
      join(dir, DOC),
      doc(await expectedRows(source, join(dir, 'apps/api/src/modules'))),
    );
    const run = () =>
      spawnSync(process.execPath, [join(here, 'module-table.mjs')], {
        env: { ...process.env, GUARDS_REPO: dir },
        encoding: 'utf8',
      });
    writeFileSync(join(dir, RULE), source);
    assert.equal(run().status, 0);
    writeFileSync(join(dir, RULE), withEdge(source));
    const failed = run();
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /FAIL `orders`/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
