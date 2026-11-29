#!/usr/bin/env node
// Per-checkout development environment, so parallel checkouts on one host never share a database.
// Every value is derived from this checkout's path; a variable already set in the environment wins.
//
//   node scripts/dev-env.mjs                     print this checkout's values
//   node scripts/dev-env.mjs --get PORT          print one value
//   node scripts/dev-env.mjs --export            print `export` lines (scripts/docker.sh uses them)
//   node scripts/dev-env.mjs [--free VAR,...] cmd [args...]
//                                                run cmd with the values set; with --free, first fail
//                                                if a listed port is already taken, naming the variable
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename, resolve } from 'node:path';

const root = realpathSync(resolve(import.meta.dirname, '..'));
const hash = createHash('sha256').update(root).digest();
const slug = basename(root)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 24);
// One offset per checkout, 0-999, shared by the three ports so they are easy to tell apart.
const offset = hash.readUInt32BE(0) % 1000;

const env = process.env;
const values = {};
values.POKE_DB_PROJECT = env.POKE_DB_PROJECT || `poke-life-${slug}-${hash.toString('hex', 0, 3)}`;
values.POKE_DB_VOLUME = env.POKE_DB_VOLUME || `${values.POKE_DB_PROJECT}_pgdata`;
values.POKE_DB_PORT = env.POKE_DB_PORT || String(20000 + offset);
values.DATABASE_URL =
  env.DATABASE_URL || `postgresql://poke:poke@127.0.0.1:${values.POKE_DB_PORT}/poke`;
values.PORT = env.PORT || String(21000 + offset);
values.POKE_WEB_PORT = env.POKE_WEB_PORT || String(22000 + offset);

const quote = (v) => `'${v.replaceAll("'", `'\\''`)}'`;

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

// This checkout's own running database holds POKE_DB_PORT; that is not a conflict.
function ownDatabaseHolds(port) {
  const out = spawnSync(
    resolve(root, 'scripts/docker.sh'),
    ['compose', '-f', resolve(root, 'infra/compose.dev.yml'), 'port', 'db', '5432'],
    { env: { ...env, ...values }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
  return out.status === 0 && out.stdout.trim().endsWith(`:${port}`);
}

const args = process.argv.slice(2);
if (args.length === 0) {
  for (const [k, v] of Object.entries(values)) console.log(`${k}=${v}`);
} else if (args[0] === '--get') {
  if (!(args[1] in values)) throw new Error(`dev-env: unknown value ${args[1]}`);
  console.log(values[args[1]]);
} else if (args[0] === '--export') {
  for (const [k, v] of Object.entries(values)) console.log(`export ${k}=${quote(v)}`);
} else {
  let command = args;
  if (args[0] === '--free') {
    command = args.slice(2);
    for (const name of args[1].split(',')) {
      const port = values[name];
      if (await isFree(port)) continue;
      if (name === 'POKE_DB_PORT' && ownDatabaseHolds(port)) continue;
      const how = name in env ? 'set in your environment' : 'derived for this checkout';
      console.error(
        `dev-env: port ${port} (${name}, ${how}) is already in use by another process.\n` +
          `Pick a free port and export it for every command in this checkout, e.g. export ${name}=<port>`,
      );
      process.exit(1);
    }
  }
  const child = spawn(command[0], command.slice(1), {
    env: { ...env, ...values },
    stdio: 'inherit',
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(signal, () => child.kill(signal));
  child.on('error', (error) => {
    console.error(`dev-env: cannot run ${command[0]}: ${error.message}`);
    process.exit(127);
  });
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}
