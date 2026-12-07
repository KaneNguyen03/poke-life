import { readFileSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const stat = (pid) => {
  try {
    const text = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const [state, ppid] = text.slice(text.lastIndexOf(') ') + 2).split(' ');
    return { state, ppid: Number(ppid) };
  } catch {
    return null;
  }
};
const running = (pid) => !['Z', 'X', undefined].includes(stat(pid)?.state);
const children = (pid) =>
  readdirSync('/proc')
    .filter((d) => /^\d+$/.test(d) && stat(d)?.ppid === pid)
    .map((d) => {
      try {
        return { pid: Number(d), argv: readFileSync(`/proc/${d}/cmdline`, 'utf8').split('\0') };
      } catch {
        return { pid: Number(d), argv: [] };
      }
    });
const napping = (pid) =>
  stat(pid)?.state === 'S' &&
  children(pid).some((c) => c.argv[0]?.endsWith('sleep') && c.argv[1] === '20');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const z = spawn('bash', ['-c', 'sleep 0.2 & exec sleep 3'], { stdio: 'ignore' });
await wait(800);
for (const k of children(z.pid)) {
  let kill0;
  try { process.kill(k.pid, 0); kill0 = true; } catch { kill0 = false; }
  console.log(JSON.stringify({ child: k.pid, argv: k.argv, state: stat(k.pid)?.state, running: running(k.pid), kill0, napping20: napping(z.pid) }));
}
z.kill('SIGKILL');
