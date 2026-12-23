import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const clone = process.argv[2];
const scratch = process.argv[3];
const PUB = 'apps/api/src/modules/config/config.test.ts';
const V = /JWT_SECRET: '([^']+)'/.exec(readFileSync(join(clone, PUB), 'utf8'))[1];
const R = () => randomBytes(24).toString('hex');
const base = (name) =>
  ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY']
    .filter((n) => n !== name)
    .map((n) => `${n}=${R()}`)
    .join('\n') + '\n';

const dirs = [];
function checkout() {
  const dir = mkdtempSync(join(scratch, 'refusal-'));
  dirs.push(dir);
  for (const f of ['infra/deploy.sh', 'infra/compose.prod.yml', 'infra/cloudflared/config.yml', PUB])
    cpSync(join(clone, f), join(dir, f));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  writeFileSync(join(dir, 'scripts/docker.sh'), '#!/bin/sh\necho "$*" >> "$0.calls"\nexit 1\n', { mode: 0o755 });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', '.'], { cwd: dir });
  return dir;
}

const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([k]) => !/^(ANTHROPIC|CLOUDFLARE|CF)_/.test(k) && !['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN'].includes(k),
  ),
);

function composeValue(dir, name) {
  const r = spawnSync(join(clone, 'scripts/docker.sh'), ['compose', '-f', join(dir, 'infra/compose.prod.yml'), 'config', '--format', 'json'], {
    encoding: 'utf8',
    env: cleanEnv,
  });
  if (r.status !== 0) return { error: r.stderr.split('\n').find((l) => l.trim()) ?? `exit ${r.status}` };
  const j = JSON.parse(r.stdout);
  const svc = name === 'POSTGRES_PASSWORD' ? 'db' : name === 'TUNNEL_TOKEN' ? 'cloudflared' : 'api';
  return { value: j.services[svc].environment[name] };
}

const variants = [
  ['plain', `JWT_SECRET=${V}`],
  ['double quotes', `JWT_SECRET="${V}"`],
  ['single quotes', `JWT_SECRET='${V}'`],
  ['spaces around =', `JWT_SECRET = ${V}`],
  ['trailing space', `JWT_SECRET=${V}   `],
  ['carriage return (CRLF line)', `JWT_SECRET=${V}\r`],
  ['double quotes + CRLF', `JWT_SECRET="${V}"\r`],
  ['export', `export JWT_SECRET=${V}`],
  ['export + tab + comment', `export\tJWT_SECRET=${V}\t# c`],
  ['YAML style "KEY: value"', `JWT_SECRET: ${V}`],
  ['double quotes + inline comment', `JWT_SECRET="${V}" # from the test`],
  ['single quotes + inline comment', `JWT_SECRET='${V}' # from the test`],
  ['double-quoted, split over two lines', `JWT_SECRET="${V.slice(0, 19)}\n${V.slice(19)}"`],
  ['double-quoted, closing quote on next line', `JWT_SECRET="${V}\n"`],
  ['space inside double quotes', `JWT_SECRET="${V} "`],
  ['published first, random last', `JWT_SECRET=${V}\nJWT_SECRET=${R()}`],
  ['random first, published last', `JWT_SECRET=${R()}\nJWT_SECRET=${V}`],
  ['interpolated from two parts', `A1=${V.slice(0, 19)}\nA2=${V.slice(19)}\nJWT_SECRET=\${A1}\${A2}`],
  ['a 32-char part of the published value', `JWT_SECRET=${V.slice(3, 35)}`],
  ['published + suffix', `JWT_SECRET=${V}x`],
  ['empty', `JWT_SECRET=`],
  ['missing', ``],
];

console.log('variant | deploy.sh | docker called | compose JWT_SECRET');
for (const [label, line] of variants) {
  const dir = checkout();
  writeFileSync(join(dir, 'infra/.env'), base('JWT_SECRET') + line + '\n');
  const run = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-refusal-probe'], { encoding: 'utf8', env: cleanEnv });
  const refused = run.status === 1 && /JWT_SECRET is a value published/.test(run.stderr);
  const leaked = run.stderr.includes(V) || run.stdout.includes(V);
  const called = existsSync(join(dir, 'scripts/docker.sh.calls'));
  const c = composeValue(dir, 'JWT_SECRET');
  const got =
    c.error !== undefined
      ? `compose error: ${c.error.slice(0, 120)}`
      : c.value === V
        ? 'EQUALS published'
        : c.value === undefined || c.value === ''
          ? 'empty'
          : c.value.includes(V)
            ? `contains published (+${c.value.length - V.length} chars${/\s/.test(c.value.replace(V, '')) ? ', whitespace' : ''})`
            : V.includes(c.value)
              ? `part of published (${c.value.length} chars)`
              : 'other value';
  console.log(`${label} | ${refused ? 'REFUSED' : `passed (exit ${run.status})`}${leaked ? ' LEAKED VALUE' : ''} | ${called} | ${got}`);
}

console.log('\nper variable, published vs random:');
for (const name of ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY']) {
  for (const [kind, value] of [['published', V], ['random', R()]]) {
    const dir = checkout();
    writeFileSync(join(dir, 'infra/.env'), base(name) + `${name}=${value}\n`);
    const run = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-refusal-probe'], { encoding: 'utf8', env: cleanEnv });
    const called = existsSync(join(dir, 'scripts/docker.sh.calls'));
    const msg = run.stderr.split('\n').find((l) => l.startsWith('deploy:')) ?? '(no deploy: line)';
    console.log(`${name} ${kind}: exit ${run.status}, docker called ${called}, ${msg.includes(V) ? 'LEAKED' : msg}`);
  }
}
for (const d of dirs) rmSync(d, { recursive: true, force: true });
