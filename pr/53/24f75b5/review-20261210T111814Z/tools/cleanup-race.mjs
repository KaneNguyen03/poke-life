import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const [src, tmp, rounds = '200'] = process.argv.slice(2);
const text = readFileSync(src, 'utf8');
const helpers = text.slice(text.indexOf('const stat = (pid) =>'), text.indexOf('const napping = (pid) =>'));
const { stat, running, cmdline, stopIf, stopStub, recorded } = new Function('readFileSync', 'readdirSync', `${helpers}; return { stat, running, cmdline, stopIf, stopStub, recorded };`)(readFileSync, readdirSync);
const gone = (pid) => !existsSync(`/proc/${pid}`);
let threw = 0, esrchPath = 0, homesLeft = 0, alive = 0, notReady = 0;
const errors = new Set();
for (let i = 0; i < Number(rounds); i++) {
  const home = mkdtempSync(join(tmp, 'race-home-'));
  const bin = join(home, 'bin'); mkdirSync(bin); writeFileSync(join(bin, 'npm'), '');
  const r = spawnSync('bash', ['-c', '( exec node -e "setInterval(() => {}, 1000)" "$1" ) > /dev/null 2>&1 & echo $!', '_', join(bin, 'npm')], { encoding: 'utf8' });
  const pid = Number(r.stdout.trim());
  let ready = false; for (const end = Date.now() + 30000; Date.now() < end && !(ready = cmdline(pid).includes(join(bin, "npm"))); );
  if (!ready) notReady++;
  const cleanup = () => {
    stopIf(pid, (argv) => {
      if (!argv.includes(join(bin, 'npm'))) return false;
      process.kill(pid, 'SIGKILL');
      for (const end = Date.now() + 5000; Date.now() < end && !gone(pid); );
      if (gone(pid)) esrchPath++;
      return true;
    });
    rmSync(home, { recursive: true, force: true });
  };
  try { cleanup(); } catch (e) { threw++; errors.add(e.code ?? e.message); rmSync(home, { recursive: true, force: true }); }
  if (existsSync(home)) homesLeft++;
  if (!gone(pid) && running(pid)) { alive++; if (cmdline(pid).includes(join(bin, "npm"))) process.kill(pid, "SIGKILL"); }
}
console.log(`${rounds} rounds: the stub was gone before the kill in ${esrchPath}; cleanup threw ${threw}${errors.size ? ' (' + [...errors].join(',') + ')' : ''}; homes left ${homesLeft}; stubs still running after cleanup ${alive} (then stopped by pid); stub not ready after 30 s ${notReady}`);
