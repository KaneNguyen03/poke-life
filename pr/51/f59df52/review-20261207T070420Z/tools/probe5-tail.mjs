test('P5: a signal case whose wait times out leaves the script running after its stubs are gone', async () => {
  const s = setup();
  const p = (() => {
    s.write(join(s.state, 'load'), '4.01');
    return s.start();
  })();
  await until(() => p.out.includes('host busy') && napping(p.child.pid));
  const pid = p.child.pid;
  s.cleanup();
  const t0 = Date.now();
  const res = await Promise.race([p.done, new Promise((r) => setTimeout(() => r('still running after 40 s'), 40000))]);
  console.log(JSON.stringify({ pid, after: Date.now() - t0, result: res, lastLines: p.out.trim().split('\n').slice(-4) }));
  try { process.kill(-pid, 'SIGKILL'); } catch {}
});
