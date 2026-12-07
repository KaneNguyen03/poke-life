import { readFileSync, readdirSync, symlinkSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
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
const out = (...a) => console.log(...a);
const dir = mkdtempSync('/tmp/procprobe-');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const name of ['a) Z 1 (b', 'sp ace', 'x)', ') S 999 )']) {
    const link = join(dir, name);
    symlinkSync('/usr/bin/sleep', link);
    const p = spawn(link, ['5'], { stdio: 'ignore' });
    await wait(300);
    const raw = readFileSync(`/proc/${p.pid}/stat`, 'utf8').split(' ').slice(0, 6).join(' ');
    const ps = spawnSync('ps', ['-o', 'stat=,ppid=', '-p', String(p.pid)], { encoding: 'utf8' }).stdout.trim();
    out(JSON.stringify({ name, raw, parsed: stat(p.pid), ps, running: running(p.pid), childOfMe: children(process.pid).some((c) => c.pid === p.pid) }));
    p.kill('SIGKILL');
    await wait(100);
    out(JSON.stringify({ name, afterKillReaped: stat(p.pid), running: running(p.pid) }));
  }
  const z = spawn('bash', ['-c', '( exit 0 ) & exec sleep 3'], { stdio: 'ignore' });
  await wait(500);
  const kids = children(z.pid);
  for (const k of kids) {
    let kill0;
    try { process.kill(k.pid, 0); kill0 = true; } catch { kill0 = false; }
    out(JSON.stringify({ zombieCandidate: k.pid, argv: k.argv, state: stat(k.pid)?.state, running: running(k.pid), kill0 }));
  }
  z.kill('SIGKILL');
  out(JSON.stringify({ gone: 999999999, stat: stat(999999999), running: running(999999999), children: children(999999999).length }));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
