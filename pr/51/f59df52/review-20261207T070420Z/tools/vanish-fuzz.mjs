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
const oldNapping = (pid) =>
  stat(pid)?.state === 'S' &&
  children(pid).some((c) => c.argv[0].endsWith('sleep') && c.argv[1] === '20');
const parent = spawn('bash', ['-c', 'while :; do /bin/true & wait; done'], { stdio: 'ignore' });
let reads = 0, kids = 0, emptyArgv = 0, newThrew = 0, oldThrew = 0;
const end = Date.now() + 10000;
while (Date.now() < end) {
  reads++;
  for (const c of children(parent.pid)) {
    kids++;
    if (c.argv.length === 0) emptyArgv++;
  }
  try { napping(parent.pid); } catch { newThrew++; }
  try { oldNapping(parent.pid); } catch { oldThrew++; }
}
parent.kill('SIGKILL');
console.log(JSON.stringify({ reads, childrenSeen: kids, vanishedBetweenReads: emptyArgv, napping_headThrew: newThrew, napping_aec1873Threw: oldThrew }));
