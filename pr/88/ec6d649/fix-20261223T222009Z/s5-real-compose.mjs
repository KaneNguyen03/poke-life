// Usage: node s5-real-compose.mjs <repo> <scratch>
// Runs infra/deploy.sh on each of the review's three malformed .env forms, with the real compose
// resolving the file. Prints the script's output only after checking that no 8-character part of
// the published value is in it, and the docker calls the script made.
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [repo, scratch] = process.argv.slice(2);
const PUBLISHED_FILE = 'apps/api/src/modules/config/config.test.ts';
const value = /JWT_SECRET: '([^']+)'/.exec(readFileSync(join(repo, PUBLISHED_FILE), 'utf8'))[1];
const standIn = /const STAND_IN = `([\s\S]*?)`;/
  .exec(readFileSync(join(repo, 'infra/test/deploy.test.mjs'), 'utf8'))[1]
  .replaceAll('\\\\', '\\')
  .replaceAll('\\$', '$');
const secrets = ['POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY']
  .map((name) => `${name}=${randomBytes(32).toString('hex')}`)
  .join('\n');
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([name]) => !/^(JWT_SECRET|POSTGRES_PASSWORD|TUNNEL_TOKEN|ANTHROPIC_API_KEY)$/.test(name),
  ),
);
let clean = true;
for (const [form, line] of [
  ['unterminated double quote', `JWT_SECRET="${value}`],
  ['required variable with the value as its message', `JWT_SECRET=\${QA_MISSING:?${value}}`],
  ['invalid template', `JWT_SECRET=\${${value}`],
]) {
  const dir = mkdtempSync(join(scratch, 's5-'));
  for (const file of ['infra/deploy.sh', 'infra/compose.prod.yml', 'infra/cloudflared/config.yml', PUBLISHED_FILE])
    cpSync(join(repo, file), join(dir, file));
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, 'scripts/docker.sh'), standIn, { mode: 0o755 });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', '.'], { cwd: dir });
  writeFileSync(join(dir, 'infra/.env'), `${secrets}\n${line}\n`);
  const run = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-s5-probe'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...env, REAL_DOCKER: join(repo, 'scripts/docker.sh') },
  });
  const output = run.stdout + run.stderr;
  const leaked = [...Array(value.length - 7).keys()].some((at) => output.includes(value.slice(at, at + 8)));
  const callsFile = join(dir, 'scripts/docker.sh.calls');
  const calls = existsSync(callsFile) ? readFileSync(callsFile, 'utf8').trim().split('\n') : [];
  console.log(`== ${form}: exit ${run.status}, part of the value in the output: ${leaked ? 'YES' : 'no'}`);
  if (!leaked) console.log(output.replaceAll(dir, '<checkout>').trimEnd());
  console.log(`docker calls (${calls.length}):`);
  for (const call of calls) console.log(`  ${call.replaceAll(dir, '<checkout>')}`);
  clean &&= !leaked && calls.length === 1;
  rmSync(dir, { recursive: true, force: true });
}
process.exit(clean ? 0 : 1);
