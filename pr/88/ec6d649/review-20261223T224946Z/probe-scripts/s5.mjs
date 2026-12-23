import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, scratch, ref] = process.argv.slice(2);
const PUB = 'apps/api/src/modules/config/config.test.ts';
const V = /JWT_SECRET: '([^']+)'/.exec(readFileSync(join(clone, PUB), 'utf8'))[1];
const R = () => randomBytes(24).toString('hex');
const NAMES = ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY'];
const base = (skip) => NAMES.filter((n) => n !== skip).map((n) => `${n}=${R()}`).join('\n') + '\n';
const dirs = [];
function checkout(standIn) {
  const dir = mkdtempSync(join(scratch, 's5-'));
  dirs.push(dir);
  for (const f of ['infra/compose.prod.yml', 'infra/cloudflared/config.yml', PUB]) cpSync(join(clone, f), join(dir, f));
  writeFileSync(join(dir, 'infra/deploy.sh'), execFileSync('git', ['-C', clone, 'show', `${ref}:infra/deploy.sh`]), { mode: 0o755 });
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  writeFileSync(join(dir, 'scripts/docker.sh'), standIn, { mode: 0o755 });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', 'infra/deploy.sh', 'infra/compose.prod.yml', 'infra/cloudflared', 'apps', 'scripts'], { cwd: dir });
  return dir;
}
// The real compose for `config --environment`; every later call is recorded and fails, so nothing starts.
const FORWARD = (docker) => `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$0.calls"
if [[ $* == *" config --environment" ]]; then exec ${docker} "$@"; fi
exit 1
`;
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC|CLOUDFLARE|CF)_/.test(k) && !NAMES.includes(k)),
);
const windows = (s) => { let n = 0; for (let i = 0; i + 8 <= V.length; i++) if (s.includes(V.slice(i, i + 8))) n++; return n; };
function run(label, envText, { standIn = FORWARD(`"${clone}/scripts/docker.sh"`), extraEnv = {}, noEnvFile = false } = {}) {
  const dir = checkout(standIn);
  if (!noEnvFile) writeFileSync(join(dir, 'infra/.env'), envText);
  const r = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-s5-probe'], { encoding: 'utf8', env: { ...cleanEnv, ...extraEnv } });
  const calls = existsSync(join(dir, 'scripts/docker.sh.calls')) ? readFileSync(join(dir, 'scripts/docker.sh.calls'), 'utf8').trim().split('\n') : [];
  const out = r.stdout + r.stderr;
  const later = calls.filter((c) => !c.endsWith(' config --environment'));
  const lines = out.split('\n').filter((l) => l.trim() && !/level=warning/.test(l)).map((l) => l.replaceAll(dir, '<checkout>').replaceAll(V, '<PUBLISHED>').slice(0, 150));
  const warnings = out.split('\n').filter((l) => /level=warning/.test(l)).length;
  console.log(`${label}: exit ${r.status}; 8-char pieces of the value in the output: ${windows(out)}; later Docker calls: ${later.length ? later.map((c) => c.split(' ').slice(-3).join(' ')).join(', ') : 'none'}`);
  for (const l of lines) console.log(`    | ${l}`);
  if (warnings) console.log(`    | (${warnings} compose warning lines)`);
}
console.log(`== infra/deploy.sh of ${ref}, real compose for config --environment`);
run('unterminated double quote', base('JWT_SECRET') + `JWT_SECRET="${V}\n`);
run('${QA_MISSING:?<value>}', base('JWT_SECRET') + `JWT_SECRET=\${QA_MISSING:?${V}}\n`);
run('${<value>', base('JWT_SECRET') + `JWT_SECRET=\${${V}\n`);
run('no = sign', base('JWT_SECRET') + `JWT_SECRET ${V}\n`);
run('name with a space', base('JWT_SECRET') + `JWT SECRET=${V}\n`);
run('well-formed, random JWT_SECRET', base(''));
run('well-formed, published JWT_SECRET', base('JWT_SECRET') + `JWT_SECRET=${V}\n`);
run('no infra/.env at all', '', { noEnvFile: true });
run('no Docker access (scripts/docker.sh refuses, as for a user outside the docker group)', base(''), {
  standIn: `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "$0.calls"\necho "docker: $(id -un) is not in the docker group" >&2; exit 1\n`,
});
run('docker binary missing (docker.sh execs a docker that is not there)', base(''), {
  standIn: FORWARD('/nonexistent/bin/docker'),
});
run('Docker daemon unreachable (DOCKER_HOST to nothing)', base(''), { extraEnv: { DOCKER_HOST: 'unix:///nonexistent/docker.sock' } });
for (const d of dirs) rmSync(d, { recursive: true, force: true });
