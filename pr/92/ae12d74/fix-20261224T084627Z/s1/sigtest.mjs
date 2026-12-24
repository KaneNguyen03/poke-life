import { spawn } from 'node:child_process';
import { connect } from 'node:net';

const [signal, cwd] = process.argv.slice(2);
const title = 'a press while the builder still waits for its first read of the ingredients';
const command = `node scripts/dev-env.mjs --sync && npm run build && npx --no-install playwright test e2e/ai-suggest.spec.ts -g "${title}"`;
const child = spawn('bash', ['-c', command], {
  cwd,
  detached: true,
  env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' },
});
let out = '';
child.stdout.on('data', (d) => (out += d));
child.stderr.on('data', (d) => (out += d));
const alive = (pgid) => {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch {
    return false;
  }
};
const held = (port, host) =>
  new Promise((done) => {
    const s = connect({ port, host });
    s.on('connect', () => (s.destroy(), done(true)));
    s.on('error', () => done(false));
  });
while (!/Running 1 test/.test(out)) await new Promise((r) => setTimeout(r, 100));
await new Promise((r) => setTimeout(r, 1500));
const sent = Date.now();
process.kill(-child.pid, signal);
while (alive(child.pid) && Date.now() - sent < 30_000) await new Promise((r) => setTimeout(r, 50));
const gone = Date.now() - sent;
await new Promise((r) => setTimeout(r, 500));
console.log(
  `${signal}: group ${alive(child.pid) ? 'still alive' : 'gone'} after ${gone} ms; api port held: ${await held(<api-port>, '127.0.0.1')}; web port held: ${(await held(<web-port>, '127.0.0.1')) || (await held(<web-port>, '::1'))}`,
);
console.log(out.split('\n').slice(-6).join('\n'));
process.exit(0);
