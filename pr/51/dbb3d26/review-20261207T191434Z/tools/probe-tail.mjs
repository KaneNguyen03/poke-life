
const sleepMs = (ms) => new Promise((r) => setTimeout(() => r('still running after ' + ms + ' ms'), ms));
const guardCalls = () => {
  const f = join(process.env.GUARD, 'calls');
  return existsSync(f) ? readFileSync(f, 'utf8') : '';
};
const report = (name, data) =>
  writeFileSync(join(process.env.PROBE_OUT, name + '.json'), JSON.stringify(data, null, 1));
for (const [name, plan, load, ready] of [
  ['R2a-load-gate', {}, '4.01', (s, p) => p.out.includes('host busy') && napping(p.child.pid)],
  [
    'R2b-hung-reset',
    { reset: { hang: true } },
    '0.50',
    (s, p) => s.read('hanging-reset') && p.out.includes('stub reset'),
  ],
]) {
  test(`${name}: what a timed-out signal case leaves after its finally`, async () => {
    const s = setup({ plan });
    let pid, stub, kids;
    try {
      s.write(join(s.state, 'load'), load);
      writeFileSync(join(process.env.GUARD, 'calls'), '');
      const p = s.start();
      await until(() => ready(s, p));
      pid = p.child.pid;
      kids = children(pid).map((c) => c.pid);
      stub = Number(s.read('hanging-reset')) || null;
      s.cleanup();
      const t0 = Date.now();
      const res = await Promise.race([p.done, sleepMs(25000)]);
      await sleepMs(1000);
      report(name, {
        afterMs: Date.now() - t0,
        script: res,
        scriptRunning: running(pid),
        childrenSeenBeforeCleanup: kids.length,
        childrenRunning: kids.filter(running).length,
        stubRunning: stub ? running(stub) : null,
        guardCallsAfterCleanup: guardCalls(),
      });
    } finally {
      const left = [pid, ...(kids ?? []), stub].filter((x) => x && running(x));
      if (left.length) report(name + '-killed', { killedByProbe: left.length });
      if (pid && running(pid)) process.kill(-pid, 'SIGKILL');
      for (const x of [...(kids ?? []), stub]) if (x && running(x)) process.kill(x, 'SIGKILL');
    }
  });
}
