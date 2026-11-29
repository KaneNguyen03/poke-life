#!/usr/bin/env node
// Per-checkout development environment, so parallel checkouts on one host never share a database.
// Every value is derived from this checkout's path; a variable exported in the shell wins.
// The root .env is the one place every tool reads: each run rewrites the block of derived values at
// its end, so `npx prisma`, `npx vitest` and `node --env-file` agree with the npm scripts.
//
//   node scripts/dev-env.mjs                    write .env, print this checkout's values
//   node scripts/dev-env.mjs --get PORT         print one value
//   node scripts/dev-env.mjs --sync             write .env only (npm postinstall)
//   node scripts/dev-env.mjs --export ARGS...   `export` lines for scripts/docker.sh ARGS; empty unless
//                                               ARGS use infra/compose.dev.yml
//   node scripts/dev-env.mjs --destroy          remove this checkout's container and volume, refusing
//                                               anything another checkout created
//   node scripts/dev-env.mjs [--own-db] [--free VAR,...] [cmd [args...]]
//                                               write .env, check the ports, run cmd with the values.
//                                               --own-db: refuse an exported DATABASE_URL that names
//                                               another database than this checkout's container's
//
// An exported DATABASE_URL is a database you run yourself (CI's Postgres service): the workspace
// scripts and the tools use it as is, and the root db:* scripts, which manage this checkout's
// container, refuse it unless it names that container's database.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename, resolve } from 'node:path';

const root = realpathSync(resolve(import.meta.dirname, '..'));
const dockerSh = resolve(root, 'scripts/docker.sh');
const composeFile = resolve(root, 'infra/compose.dev.yml');
const env = process.env;

const hash = createHash('sha256').update(root).digest();
const id = hash.toString('hex', 0, 3);
const slug = basename(root)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 24);
// One offset per checkout, 0-999, shared by the three ports so they are easy to tell apart.
const offset = hash.readUInt32BE(0) % 1000;

const values = {};
values.POKE_DB_PROJECT = env.POKE_DB_PROJECT || `poke-life-${slug}-${id}`;
values.POKE_DB_VOLUME = env.POKE_DB_VOLUME || `${values.POKE_DB_PROJECT}_pgdata`;
// The database name is per checkout too: a checkout that reaches another checkout's server (a port
// collision, a stale URL) gets "database does not exist" instead of someone else's data.
values.POKE_DB_NAME = env.POKE_DB_NAME || `poke_${id}`;
values.POKE_DB_PORT = env.POKE_DB_PORT || String(20000 + offset);
values.DATABASE_URL =
  env.DATABASE_URL ||
  `postgresql://poke:poke@127.0.0.1:${values.POKE_DB_PORT}/${values.POKE_DB_NAME}`;
values.PORT = env.PORT || String(21000 + offset);
values.POKE_WEB_PORT = env.POKE_WEB_PORT || String(22000 + offset);
// The origins the API accepts on its state-changing auth routes (#25): this checkout's web app.
values.WEB_ORIGINS =
  env.WEB_ORIGINS ||
  `http://localhost:${values.POKE_WEB_PORT},http://127.0.0.1:${values.POKE_WEB_PORT}`;

const how = (name) => (env[name] ? 'set in your environment' : 'derived for this checkout');
const quote = (v) => `'${v.replaceAll("'", `'\\''`)}'`;
const fail = (message) => {
  console.error(`dev-env: ${message}`);
  process.exit(1);
};

// --- .env --------------------------------------------------------------------------------------
const BEGIN =
  '# >>> scripts/dev-env.mjs: this checkout. Rewritten on every run; export a variable to override.';
const END = '# <<< scripts/dev-env.mjs';

// The comment of the .env.example before #24, which a copied .env still carries.
const STALE_COMMENTS = [
  '# infra/compose.dev.yml publishes Postgres on 127.0.0.1:5432. If that port is taken, export',
  '# POKE_DB_PORT before `npm run db:up` and change the port here to match.',
];

function syncEnvFile() {
  const file = resolve(root, '.env');
  const example = resolve(root, '.env.example');
  const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const source = before || (existsSync(example) ? readFileSync(example, 'utf8') : '');
  const kept = [];
  const replaced = [];
  let inBlock = false;
  let blockOwner = null;
  for (const line of source.split('\n')) {
    if (line === BEGIN) inBlock = true;
    if (inBlock) {
      if (line.startsWith('POKE_CHECKOUT=')) blockOwner = line.slice('POKE_CHECKOUT='.length);
      if (line === END) inBlock = false;
      continue;
    }
    if (STALE_COMMENTS.includes(line)) continue;
    const key = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (key && key[1] in values) {
      if (key[2].trim().replace(/^['"]|['"]$/g, '') !== values[key[1]]) replaced.push(key[1]);
      continue;
    }
    kept.push(line);
  }
  while (kept.length && kept.at(-1) === '') kept.pop();
  const block = [`POKE_CHECKOUT=${root}`, ...Object.entries(values).map(([k, v]) => `${k}=${v}`)];
  const after = [...kept, '', BEGIN, ...block, END, ''].join('\n');
  if (after === before) return;
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, after);
  renameSync(tmp, file);
  if (replaced.length)
    console.error(`dev-env: .env had its own ${replaced.join(', ')}; now this checkout's values.`);
  if (blockOwner && blockOwner !== root)
    console.error(
      `dev-env: .env was written for checkout ${blockOwner}; now this checkout's values.`,
    );
}

// --- Docker ------------------------------------------------------------------------------------
function docker(args) {
  const out = spawnSync(dockerSh, args, {
    env: { ...env, ...values },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (out.status !== 0) return null;
  return out.stdout
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'));
}
const LABELS = '{{.Label "com.docker.compose.project"}}\t{{.Label "poke.checkout"}}';

function canListen(port, host) {
  return new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.listen({ port: Number(port), host, exclusive: true }, () =>
      server.close(() => done(true)),
    );
  });
}
// Loopback (where Docker publishes the database) and the wildcard (where Node and Vite listen).
const isFree = async (port) => (await canListen(port, '127.0.0.1')) && canListen(port);

// The database port is fine when free, or when this checkout's own database publishes it.
async function dbPortProblem() {
  const port = values.POKE_DB_PORT;
  if (await isFree(port)) return null;
  const holder = docker(['ps', '--filter', `publish=${port}`, '--format', `${LABELS}\t{{.Names}}`]);
  const [project, checkout, name] = holder?.[0] ?? [];
  if (project === values.POKE_DB_PROJECT && checkout === root) return null;
  const who = name
    ? `container ${name}${checkout ? ` of checkout ${checkout}` : ''}`
    : 'another process';
  return (
    `port ${port} (POKE_DB_PORT, ${how('POKE_DB_PORT')}) is held by ${who}, not this checkout's database.\n` +
    `Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>`
  );
}

// The database the root db:* scripts act on: the drop runs in the container's own database, so an
// exported DATABASE_URL must name that same database, or migrate and seed would go elsewhere.
function foreignUrlProblem() {
  if (!env.DATABASE_URL) return null;
  let url;
  try {
    url = new URL(env.DATABASE_URL);
  } catch {
    return `DATABASE_URL is exported but is not a URL: ${env.DATABASE_URL}`;
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  const name = decodeURIComponent(url.pathname.slice(1));
  if (local && url.port === values.POKE_DB_PORT && name === values.POKE_DB_NAME) return null;
  return (
    `DATABASE_URL is exported and names ${url.host}/${name}, not this checkout's database ` +
    `(127.0.0.1:${values.POKE_DB_PORT}/${values.POKE_DB_NAME}).\n` +
    `The root db:* scripts reset, migrate and seed this checkout's database only. Unset it ` +
    `(unset DATABASE_URL; the scripts derive it), or run the workspace scripts against your own ` +
    `database: npm run db:migrate -w @poke-life/api, npm run db:seed -w @poke-life/api`
  );
}

async function portProblem(name) {
  if (name === 'POKE_DB_PORT') return dbPortProblem();
  if (await isFree(values[name])) return null;
  return (
    `port ${values[name]} (${name}, ${how(name)}) is already in use by another process.\n` +
    `Pick a free port and export it for every command in this checkout: export ${name}=<port>`
  );
}

function destroy() {
  const project = values.POKE_DB_PROJECT;
  const filter = ['--filter', `label=com.docker.compose.project=${project}`];
  const containers = docker(['ps', '-a', ...filter, '--format', `${LABELS}\t{{.Names}}`]);
  const volumes = docker(['volume', 'ls', ...filter, '--format', `${LABELS}\t{{.Name}}`]);
  if (!containers || !volumes) fail('cannot list Docker containers and volumes; nothing removed.');
  const foreign = [...containers, ...volumes].filter(([, checkout]) => checkout !== root);
  if (foreign.length)
    fail(
      `refusing to remove project ${project} (POKE_DB_PROJECT, ${how('POKE_DB_PROJECT')}): ` +
        `this checkout (${root}) did not create\n` +
        foreign
          .map(([, checkout, name]) => `  ${name} (checkout: ${checkout || 'unknown'})`)
          .join('\n'),
    );
  const down = spawnSync(
    dockerSh,
    ['compose', '-f', composeFile, 'down', '-v', '--remove-orphans'],
    {
      env: { ...env, ...values },
      stdio: 'inherit',
    },
  );
  process.exit(down.status ?? 1);
}

// --- Main --------------------------------------------------------------------------------------
const args = process.argv.slice(2);
if (args.length === 0) {
  syncEnvFile();
  for (const [k, v] of Object.entries(values)) console.log(`${k}=${v}`);
} else if (args[0] === '--get') {
  if (!(args[1] in values)) fail(`unknown value ${args[1]}`);
  console.log(values[args[1]]);
} else if (args[0] === '--sync') {
  syncEnvFile();
} else if (args[0] === '--export') {
  // Only the development compose file gets this checkout's values, and only those it needs: other
  // files (production) keep their own DATABASE_URL and PORT. The project name is pinned, because an
  // exported COMPOSE_PROJECT_NAME would otherwise beat the file's `name:`.
  if (args.slice(1).some((a) => a.endsWith('compose.dev.yml'))) {
    if (env.COMPOSE_PROJECT_NAME && env.COMPOSE_PROJECT_NAME !== values.POKE_DB_PROJECT)
      console.error(
        `dev-env: ignoring COMPOSE_PROJECT_NAME=${env.COMPOSE_PROJECT_NAME}; this checkout's project is ` +
          `${values.POKE_DB_PROJECT} (export POKE_DB_PROJECT to change it).`,
      );
    const out = {
      COMPOSE_PROJECT_NAME: values.POKE_DB_PROJECT,
      POKE_DB_PROJECT: values.POKE_DB_PROJECT,
      POKE_DB_VOLUME: values.POKE_DB_VOLUME,
      POKE_DB_NAME: values.POKE_DB_NAME,
      POKE_DB_PORT: values.POKE_DB_PORT,
      POKE_CHECKOUT: root,
    };
    for (const [k, v] of Object.entries(out)) console.log(`export ${k}=${quote(v)}`);
  }
} else if (args[0] === '--destroy') {
  destroy();
} else {
  let command = args;
  let free = [];
  let ownDb = false;
  for (;;) {
    if (command[0] === '--own-db') {
      ownDb = true;
      command = command.slice(1);
    } else if (command[0] === '--free') {
      free = command[1].split(',');
      command = command.slice(2);
    } else break;
  }
  if (ownDb) {
    const problem = foreignUrlProblem();
    if (problem) fail(problem);
  }
  syncEnvFile();
  // With a derived DATABASE_URL, check that its port is this checkout's database (or free) before
  // any command uses it, so a collision between two checkouts stops here instead of sharing data.
  if (!env.DATABASE_URL && !free.includes('POKE_DB_PORT')) free.unshift('POKE_DB_PORT');
  for (const name of free) {
    const problem = await portProblem(name);
    if (problem) fail(problem);
  }
  if (command.length === 0) process.exit(0);
  const child = spawn(command[0], command.slice(1), {
    env: { ...env, ...values },
    stdio: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(signal, () => child.kill(signal));
  child.on('error', (error) => fail(`cannot run ${command[0]}: ${error.message}`));
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}
