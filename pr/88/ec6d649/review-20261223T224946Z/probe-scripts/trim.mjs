import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [clone, scratch] = process.argv.slice(2);
const PUB = 'apps/api/src/modules/config/config.test.ts';
const V = /JWT_SECRET: '([^']+)'/.exec(readFileSync(join(clone, PUB), 'utf8'))[1];
const R = () => randomBytes(24).toString('hex');
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC|CLOUDFLARE|CF)_/.test(k) && !['JWT_SECRET','POSTGRES_PASSWORD','TUNNEL_TOKEN'].includes(k)));
for (const [label, line] of [['ANTHROPIC_API_KEY="  <v>  "', `ANTHROPIC_API_KEY="  ${V}  "`], ['ANTHROPIC_API_KEY=<v> (plain)', `ANTHROPIC_API_KEY=${V}`], ['JWT_SECRET="  <v>  " (not trimmed by the API)', `JWT_SECRET="  ${V}  "`]]) {
  const dir = mkdtempSync(join(scratch, 'trim-'));
  for (const f of ['infra/deploy.sh', 'infra/compose.prod.yml', 'infra/cloudflared/config.yml', PUB]) cpSync(join(clone, f), join(dir, f));
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, 'scripts/docker.sh'), `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "$0.calls"\nif [[ $* == *" config --environment" ]]; then exec "${clone}/scripts/docker.sh" "$@"; fi\nexit 1\n`, { mode: 0o755 });
  execFileSync('git', ['init', '-q'], { cwd: dir }); execFileSync('git', ['add', '.'], { cwd: dir });
  const others = ['JWT_SECRET', 'POSTGRES_PASSWORD', 'TUNNEL_TOKEN', 'ANTHROPIC_API_KEY'].filter((n) => !line.startsWith(n)).map((n) => `${n}=${R()}`).join('\n');
  writeFileSync(join(dir, 'infra/.env'), `${others}\n${line}\n`);
  const r = spawnSync('bash', [join(dir, 'infra/deploy.sh'), 'local-trim-probe'], { encoding: 'utf8', env: cleanEnv });
  const c = spawnSync(join(clone, 'scripts/docker.sh'), ['compose', '-f', join(dir, 'infra/compose.prod.yml'), 'config', '--format', 'json'], { encoding: 'utf8', env: cleanEnv });
  const env = JSON.parse(c.stdout).services.api.environment; const name = line.split('=')[0]; const v = env[name];
  console.log(`${label}: deploy.sh ${/published/.test(r.stderr) ? 'REFUSED' : 'passed'}; compose gives ${v === V ? 'the published value' : v.trim() === V ? 'the published value with surrounding spaces' : 'another value'}; the API's schema ${name === 'ANTHROPIC_API_KEY' ? 'trims it, so it uses the published value' : 'does not trim JWT_SECRET'}`);
  rmSync(dir, { recursive: true, force: true });
}
