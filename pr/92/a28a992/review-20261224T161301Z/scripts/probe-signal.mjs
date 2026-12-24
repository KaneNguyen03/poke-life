// usage: node probe-signal.mjs <clone> <SIGINT|SIGTERM> <api-port> <web-port>
// Starts the X1 case's check command (no defect) in its own process group, as runCheck does,
// waits until Playwright is running the test, sends the signal to the group, and reports how long
// the group took to go and who still listens on the two ports.
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, sig, api, web] = process.argv.slice(2);
const c = JSON.parse(readFileSync(join(clone, 'evals/planted/cases/p87-suggest-reread-removed/case.json'), 'utf8'));
const child = spawn('bash', ['-c', c.check.command], {
  cwd: clone,
  detached: true,
  env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' },
});
let out = '';
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const alive = () => {
  try {
    process.kill(-child.pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
const listeners = () => {
  const r = execFileSync('ss', ['-ltnpH'], { encoding: 'utf8' });
  return r
    .split('\n')
    .filter((l) => new RegExp(`:(${api}|${web})\\s`).test(l))
    .map((l) => l.replace(/\s+/g, ' ').trim());
};
const t0 = Date.now();
while (!/Running 1 test/.test(out) && Date.now() - t0 < 170_000) await new Promise((r) => setTimeout(r, 200));
if (!/Running 1 test/.test(out)) {
  console.log('never reached the test');
  process.exit(2);
}
await new Promise((r) => setTimeout(r, 4000));
console.log(`before ${sig} (at ${((Date.now() - t0) / 1000).toFixed(1)} s): listening ${JSON.stringify(listeners())}`);
const ts = Date.now();
process.kill(-child.pid, sig);
while (alive() && Date.now() - ts < 30_000) await new Promise((r) => setTimeout(r, 50));
console.log(`${sig}: the check's group ${alive() ? 'STILL ALIVE after 30 s' : `gone in ${Date.now() - ts} ms`}`);
await new Promise((r) => setTimeout(r, 5000));
const left = listeners();
console.log(`5 s later: listening ${JSON.stringify(left)}`);
console.log(`playwright said: ${(out.match(/^\s+\d+ (interrupted|passed|failed|did not run).*$/gm) ?? []).map((s) => s.trim()).join('; ') || '(no summary)'}`);
for (const l of left) {
  const pid = /pid=(\d+)/.exec(l)?.[1];
  if (pid) {
    const ps = execFileSync('ps', ['-o', 'pid=,pgid=,args=', '-p', pid], { encoding: 'utf8' }).trim();
    console.log(`left: ${ps}`);
  }
}
process.exit(0);
