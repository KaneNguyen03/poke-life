
const STALL = (tool, match) => `#!/usr/bin/env bash
if [ "$*" = ${JSON.stringify(match)} ]; then
  echo $$ > "$STUB_STATE/in-began"
  sleep 3
fi
exec ${tool} "$@"
`;
const windowTool = process.env.PROBE_WINDOW;
const stall = (s) => {
  if (windowTool === 'node')
    s.write(join(s.bin, 'node'), STALL(process.execPath, "-e process.stdout.write(String(Date.now()))"), 0o700);
  else s.write(join(s.bin, 'date'), STALL('/usr/bin/date', '+%s%3N'), 0o700);
};
for (const [how, signal] of [
  ['script', 'SIGTERM'],
  ['group', 'SIGTERM'],
  ['group', 'SIGINT'],
  ['group', 'SIGHUP'],
]) {
  test(`P3: ${signal} to the ${how} while the run start is read (${windowTool})`, async () => {
    const s = setup();
    try {
      stall(s);
      const p = s.start();
      await until(() => s.read('in-began'));
      const reader = Number(s.read('in-began'));
      process.kill(how === 'group' ? -p.child.pid : p.child.pid, signal);
      const end = await p.done;
      const run = s.runDir(p.out);
      console.log(
        JSON.stringify({
          how,
          signal,
          code: end.code,
          calls: s.calls().map((c) => c.step),
          containers: s.read('containers'),
          volumes: s.read('volumes'),
          runKept: run ? existsSync(run) : null,
          runContents: run && existsSync(run) ? readdirSync(run) : null,
          readerRunning: running(reader),
          lastLine: p.out.trim().split('\n').at(-1),
        }),
      );
      assert.ok(end.code !== 0);
      assert.deepEqual(s.calls().map((c) => c.step), ['destroy']);
    } finally {
      s.cleanup();
    }
  });
}
test('P4: which date calls the script makes during the S4 date-stub case', () => {
  const s = setup();
  try {
    s.write(
      join(s.bin, 'date'),
      `#!/usr/bin/env bash\necho "$*" >> "$STUB_STATE/date-calls"\necho 9999999999999\n`,
      0o700,
    );
    const video = join(s.home, 'a.webm');
    writeFileSync(video, Buffer.from(video));
    const r = s.run(['--selftest', '--feature', realFeatures[0], '--video', video]);
    console.log(JSON.stringify({ status: r.status, dateCalls: s.read('date-calls') }));
  } finally {
    s.cleanup();
  }
});
