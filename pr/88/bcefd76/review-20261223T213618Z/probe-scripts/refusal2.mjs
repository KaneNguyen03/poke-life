import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, scratch, mode = 'forms'] = process.argv.slice(2);
const PUB = 'apps/api/src/modules/config/config.test.ts';
const V = /JWT_SECRET: '([^']+)'/.exec(readFileSync(join(clone, PUB), 'utf8'))[1];
const R = () => randomBytes(24).toString('hex');
const NAMES = ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY'];
const base = (skip) => NAMES.filter((n) => n !== skip).map((n) => `${n}=${R()}`).join('\n') + '\n';
const STAND_IN = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$0.calls"
if [[ $* == *" config --environment" ]]; then exec "${clone}/scripts/docker.sh" "$@"; fi
exit 1
`;
const dirs = [];
function checkout() {
  const dir = mkdtempSync(join(scratch, 'refusal-'));
  dirs.push(dir);
  for (const f of ['infra/deploy.sh', 'infra/compose.prod.yml', 'infra/cloudflared/config.yml', PUB])
    cpSync(join(clone, f), join(dir, f));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  writeFileSync(join(dir, 'scripts/docker.sh'), STAND_IN, { mode: 0o755 });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', '.'], { cwd: dir });
  return dir;
}
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC|CLOUDFLARE|CF)_/.test(k) && !NAMES.includes(k)),
);
function composeValue(dir, extraEnv) {
  const r = spawnSync(join(clone, 'scripts/docker.sh'), ['compose', '-f', join(dir, 'infra/compose.prod.yml'), 'config', '--format', 'json'], {
    encoding: 'utf8', env: { ...cleanEnv, ...extraEnv },
  });
  if (r.status !== 0) return 'compose config fails';
  const v = JSON.parse(r.stdout).services.api.environment.JWT_SECRET;
  return v === V ? 'EQUALS published' : !v ? 'empty' : v.includes(V) ? `contains published (+${v.length - V.length})` : 'other value';
}
function run(envText, extraEnv = {}) {
  const dir = checkout();
  writeFileSync(join(dir, 'infra/.env'), envText);
  const r = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-refusal-probe'], { encoding: 'utf8', env: { ...cleanEnv, ...extraEnv } });
  const calls = existsSync(join(dir, 'scripts/docker.sh.calls')) ? readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8').trim().split('\n') : [];
  const msg = (r.stderr.split('\n').find((l) => l.startsWith('deploy:')) ?? '(no deploy: line)').replace(/ in a tracked file.*| of infra.*| so nothing.*/, '');
  const leaked = (r.stderr + r.stdout).includes(V);
  const other = r.stderr.split('\n').filter((l) => l && !l.startsWith('deploy:') && !/level=warning/.test(l)).map((l) => l.replaceAll(V, '<PUBLISHED>').slice(0, 140));
  return { status: r.status, msg, leaked, started: calls.some((c) => !c.endsWith(' config --environment')), other, dir };
}

if (mode === 'forms') {
  const half = V.length / 2;
  const forms = [
    ['YAML style KEY: value', `JWT_SECRET: ${V}`],
    ['double quotes + inline comment', `JWT_SECRET="${V}" # note`],
    ['two variables put together', `A1=${V.slice(0, half)}\nA2=${V.slice(half)}\nJWT_SECRET=\${A1}\${A2}`],
    ['plain', `JWT_SECRET=${V}`],
    ['double quotes', `JWT_SECRET="${V}"`],
    ['single quotes', `JWT_SECRET='${V}'`],
    ['single quotes + inline comment', `JWT_SECRET='${V}' # note`],
    ['spaces around =', `JWT_SECRET = ${V}`],
    ['trailing space', `JWT_SECRET=${V}   `],
    ['CRLF', `JWT_SECRET=${V}\r`],
    ['double quotes + CRLF', `JWT_SECRET="${V}"\r`],
    ['export', `export JWT_SECRET=${V}`],
    ['export + tab + comment', `export\tJWT_SECRET=${V}\t# c`],
    ['a 32-char part', `JWT_SECRET=${V.slice(3, 35)}`],
    ['random first, published last', `JWT_SECRET=${R()}\nJWT_SECRET=${V}`],
    ['published first, random last', `JWT_SECRET=${V}\nJWT_SECRET=${R()}`],
    ['line break: published then a 2nd line', `JWT_SECRET="${V}\nsecond"`],
    ['line break: a 1st line then published', `JWT_SECRET="first\n${V}"`],
    ['escaped \\n inside double quotes', `JWT_SECRET="first\\n${V}"`],
    ['default from interpolation ${X:-V}', `JWT_SECRET=\${QA_UNSET_X:-${V}}`],
    ['another variable with a line JWT_SECRET=V in it', `JWT_SECRET=${R()}\nQA_OTHER="x\nJWT_SECRET=${V}"`],
    ['empty', 'JWT_SECRET='],
    ['missing', ''],
  ];
  console.log('form | deploy.sh | started | compose resolves JWT_SECRET to');
  for (const [label, line] of forms) {
    const r = run(base('JWT_SECRET') + line + '\n');
    console.log(`${label} | ${r.msg.includes('published') ? 'REFUSED' : `passed (exit ${r.status}; ${r.msg})`}${r.leaked ? ' LEAKED' : ''} | ${r.started} | ${composeValue(r.dir, {})}`);
  }
  console.log('\nfrom the shell environment:');
  for (const [label, envText, extra] of [
    ['exported published, random in .env', base(''), { JWT_SECRET: V }],
    ['exported published, no JWT_SECRET in .env', base('JWT_SECRET'), { JWT_SECRET: V }],
    ['exported random, published in .env (compose uses the shell)', base('JWT_SECRET') + `JWT_SECRET=${V}\n`, { JWT_SECRET: R() }],
    ['exported part variables, .env JWT_SECRET=${P1}${P2}', base('JWT_SECRET') + 'JWT_SECRET=${QA_P1}${QA_P2}\n', { QA_P1: V.slice(0, 19), QA_P2: V.slice(19) }],
  ]) {
    const r = run(envText, extra);
    console.log(`${label} | ${r.msg.includes('published') ? 'REFUSED' : `passed (exit ${r.status}; ${r.msg})`}${r.leaked ? ' LEAKED' : ''} | ${r.started} | ${composeValue(r.dir, extra)}`);
  }
  console.log('\nper variable, published vs random:');
  for (const n of NAMES)
    for (const [k, v] of [['published', V], ['random', R()]]) {
      const r = run(base(n) + `${n}=${v}\n`);
      console.log(`${n} ${k}: exit ${r.status}, started ${r.started}, ${r.leaked ? 'LEAKED' : r.msg}`);
    }
}

if (mode === 'broken') {
  console.log('malformed infra/.env holding the published value: does any output show it?');
  for (const [label, line] of [
    ['no = sign', `JWT_SECRET ${V}`],
    ['unterminated double quote', `JWT_SECRET="${V}`],
    ['bad name before it', `1BAD=${V}`],
    ['name with a space', `JWT SECRET=${V}`],
    ['required-variable error text', `JWT_SECRET=\${QA_MISSING:?${V}}`],
    ['bad interpolation', `JWT_SECRET=\${${V}`],
    ['value with a bare quote in the middle', `JWT_SECRET=ab"${V}`],
  ]) {
    const r = run(base('JWT_SECRET') + line + '\n');
    console.log(`${label}: exit ${r.status}, started ${r.started}, ${r.msg}${r.leaked ? ' | VALUE PRINTED' : ' | value not printed'}${r.other.length ? ' | compose said: ' + r.other.join(' / ') : ''}`);
  }
}
for (const d of dirs) rmSync(d, { recursive: true, force: true });
