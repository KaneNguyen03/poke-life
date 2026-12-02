#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

class Missing extends Error {}

function reader(root) {
  return (p) => {
    const file = join(root, p);
    if (!existsSync(file)) throw new Missing(`${p} does not exist`);
    return readFileSync(file, 'utf8');
  };
}

export function jobText(yaml, job) {
  const lines = yaml.split('\n');
  const start = lines.findIndex((l) => l === `  ${job}:`);
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^ {2}[\w-]+:\s*$/.test(lines[end]) && !/^\S/.test(lines[end]))
    end++;
  return lines.slice(start, end).join('\n');
}

export function runsExactly(yaml, job, command) {
  const text = jobText(yaml, job);
  if (text === null) return `the job \`${job}\` is gone`;
  const esc = command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const line = new RegExp(`^\\s+(- )?run: ${esc}\\s*$`, 'm');
  if (!line.test(text)) return `no step in \`${job}\` runs exactly \`${command}\``;
  if (/^\s+(- )?continue-on-error:\s*(?!false\b)/m.test(text))
    return `\`${job}\` continues on error`;
  if (/^\s+(- )?if:/m.test(text)) return `\`${job}\` has an \`if:\`, so the step may not run`;
  return null;
}

function walk(root, dir, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(join(root, p)).isDirectory()) walk(root, p, out);
    else out.push(p);
  }
  return out;
}

const WORKSPACES = (root) =>
  ['apps', 'packages'].flatMap((base) =>
    existsSync(join(root, base))
      ? readdirSync(join(root, base))
          .filter((d) => existsSync(join(root, base, d, 'package.json')))
          .map((d) => `${base}/${d}`)
      : [],
  );

export function expandScript(read, root, dir, name, seen = new Set()) {
  const key = `${dir}:${name}`;
  if (seen.has(key)) return [];
  seen.add(key);
  const pkg = JSON.parse(read(join(dir, 'package.json')));
  const script = pkg.scripts?.[name];
  if (script === undefined) return [];
  const out = [`${join(dir, 'package.json')} "${name}": ${script}`];
  for (const m of script.matchAll(/npm (?:run(?:-script)?|run) ([\w:.-]+)([^&|;]*)/g)) {
    const [, target, args] = m;
    const byName = Object.fromEntries(
      WORKSPACES(root).map((w) => [JSON.parse(read(join(w, 'package.json'))).name, w]),
    );
    const ws = /(^|\s)(--workspaces|-ws)(\s|$)/.test(args)
      ? Object.values(byName)
      : [...args.matchAll(/(?:-w|--workspace)[ =](\S+)/g)].map((x) => byName[x[1]] ?? x[1]);
    for (const d of ws.length ? ws : [dir]) out.push(...expandScript(read, root, d, target, seen));
  }
  return out;
}

const DATASTORES = [
  'mongoose',
  'mongodb',
  '@nestjs/mongoose',
  '@typegoose/typegoose',
  'redis',
  'ioredis',
  '@nestjs/typeorm',
  'typeorm',
  'sequelize',
  'sequelize-typescript',
  'mysql',
  'mysql2',
  'sqlite3',
  'better-sqlite3',
  '@mikro-orm/core',
  'firebase',
  'firebase-admin',
  '@supabase/supabase-js',
  'cassandra-driver',
  'neo4j-driver',
  'dynamoose',
  '@aws-sdk/client-dynamodb',
  'nano',
  'pouchdb',
];
const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];

const prismaBlock = (schema, kind, name) =>
  new RegExp(`^${kind} ${name} \\{([^}]*)\\}`, 'm').exec(schema)?.[1] ?? null;

export const CHECKS = {
  S8: (read) =>
    runsExactly(
      read('.github/workflows/ci.yml'),
      'audit',
      'npm audit --omit=dev --audit-level=high',
    ),

  M1: (read) => {
    const yaml = read('.github/workflows/pr-guards.yml');
    const step = runsExactly(
      yaml,
      'guards-selftest',
      'node /tmp/guards/scripts/guards/no-exists-only-tests.mjs',
    );
    if (step) return step;
    if (
      !/^\s+GUARDS_REPO: \$\{\{ github\.workspace \}\}\s*$/m.test(jobText(yaml, 'guards-selftest'))
    )
      return '`guards-selftest` does not set GUARDS_REPO to the checkout';
    return null;
  },

  D7: (read, root) => {
    read('apps/api/src/modules/prisma/prisma.service.ts');
    const allowed = 'apps/api/src/modules/prisma/prisma.service.ts';
    const extra = walk(root, 'apps/api/src')
      .filter((f) => /\.[cm]?[jt]sx?$/.test(f) && !/\.test\.[cm]?[jt]sx?$/.test(f))
      .filter((f) => f !== allowed)
      .filter((f) => /\bPrismaClient\b|from ['"]@prisma\/adapter-|\bnew Pool\(/.test(read(f)));
    return extra.length ? `a Prisma client or pool outside ${allowed}: ${extra.join(', ')}` : null;
  },

  M5: (read, root) => {
    const ci = runsExactly(read('.github/workflows/ci.yml'), 'lint', 'npm run lint');
    if (ci) return ci;
    const chain = expandScript(read, root, '.', 'lint');
    if (!chain.length) return 'the root package.json has no `lint` script';
    const fixing = chain.filter((s) =>
      /\s--fix(?!-dry-run)\b|\s--write\b|prettier\s+(?:[^|&;]*\s)?-w\b/.test(
        s.split(': ').slice(1).join(': '),
      ),
    );
    return fixing.length ? `\`npm run lint\` rewrites files: ${fixing.join('; ')}` : null;
  },

  M6: (read, root) => {
    const found = ['.', ...WORKSPACES(root)].flatMap((d) => {
      const pkg = JSON.parse(read(join(d, 'package.json')));
      return DEP_FIELDS.flatMap((f) =>
        Object.keys(pkg[f] ?? {})
          .filter((n) => DATASTORES.includes(n))
          .map((n) => `${join(d, 'package.json')} ${f}.${n}`),
      );
    });
    const images = [...read('infra/compose.dev.yml').matchAll(/^\s+image:\s*(\S+)/gm)]
      .map((m) => m[1])
      .filter((i) => !/^postgres(:|$)/.test(i));
    const all = [...found, ...images.map((i) => `infra/compose.dev.yml image ${i}`)];
    return all.length ? `a second data store: ${all.join(', ')}` : null;
  },

  C5: (read) => customProduct(read('apps/api/prisma/schema.prisma')),
  C6: (read) => customProduct(read('apps/api/prisma/schema.prisma')),

  D3: (read) => {
    const schema = read('apps/api/prisma/schema.prisma');
    if (prismaBlock(schema, 'model', 'User') === null) return 'schema.prisma has no `model User`';
    const extra = [...schema.matchAll(/^model (Customer\w*|Profile\w*|Account\w*) \{/gm)];
    return extra.length
      ? `a second account table beside User: ${extra.map((m) => m[1]).join(', ')}`
      : null;
  },
};

function customProduct(schema) {
  const kinds = prismaBlock(schema, 'enum', 'ProductKind');
  const product = prismaBlock(schema, 'model', 'Product');
  if (kinds === null || product === null)
    return 'schema.prisma has no `enum ProductKind` or `model Product`';
  const values = kinds
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'));
  if (values.join(',') !== 'SIGNATURE_BOWL,SIDE')
    return `ProductKind is ${values.join(', ')}, not SIGNATURE_BOWL, SIDE: a custom bowl would be a menu row`;
  const custom = product.split('\n').filter((l) => /custom/i.test(l.replace(/\/\/.*/, '')));
  if (custom.length)
    return `Product has a custom-bowl field: ${custom.map((l) => l.trim()).join('; ')}`;
  if (/^model (Food|CustomDish\w*) \{/m.test(schema))
    return 'schema.prisma has a Food or CustomDish model';
  return null;
}

export function runChecks(root = defaultRoot, ids = Object.keys(CHECKS)) {
  const read = reader(root);
  return ids.map((id) => {
    try {
      const why = CHECKS[id](read, root);
      return { id, ok: !why, detail: why ?? '' };
    } catch (e) {
      if (e instanceof Missing || e instanceof SyntaxError)
        return { id, ok: false, detail: e.message };
      throw e;
    }
  });
}

const isMain =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  const at = argv.indexOf('--root');
  const root = at >= 0 ? resolve(argv[at + 1]) : defaultRoot;
  const results = runChecks(root);
  for (const r of results)
    console[r.ok ? 'log' : 'error'](`[v1:${r.id}] ${r.ok ? 'ok' : `FAIL: ${r.detail}`}`);
  const bad = results.filter((r) => !r.ok).length;
  console.log(
    `v1 checks: ${results.length - bad}/${results.length} hold (${relative(process.cwd(), root) || '.'})`,
  );
  process.exit(bad ? 1 : 0);
}
