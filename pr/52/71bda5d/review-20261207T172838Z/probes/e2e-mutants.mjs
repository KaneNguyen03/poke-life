import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const CLONE = '/tmp/tmp.C5lCrMve4m/clone';
const LOG = '/tmp/tmp.C5lCrMve4m/logs/23-e2e-mutants.log';
const sh = (cmd, cwd = CLONE) => {
  const r = spawnSync('bash', ['-c', `${cmd} 2>&1`], { cwd, encoding: 'utf8', timeout: 900_000 });
  return { status: r.status, out: (r.stdout ?? '').replace(/\x1b\[[0-9;]*m/g, '') };
};
const waitLoad = () => { while (Number(readFileSync('/proc/loadavg', 'utf8').split(' ')[0]) > 4) spawnSync('sleep', ['15']); };

const CANCEL = 'apps/web/src/features/orders/order-cancel.ts';
const PAGE = 'apps/web/src/features/orders/OrderPage.tsx';
const MUTANTS = [
  { id: 'E1 (author B10a, departure 7.6)', what: 'fetch again only after ORDER_INVALID_TRANSITION', file: CANCEL,
    find: "(failure.code === 'ORDER_INVALID_TRANSITION' || failure.code === 'ORDER_CONFLICT')", repl: "failure.code === 'ORDER_INVALID_TRANSITION'",
    run: ["npx --no-install playwright test e2e/tracking.spec.ts -g 'ORDER_CONFLICT'"] },
  { id: 'E2 (author B10b, departure 7.6)', what: 'afterRefetch bypasses the newer-request guard', file: PAGE,
    find: 'setCancel((current) => afterRefetch(current, refusal, fetched.data.status));', repl: 'setCancel(afterRefetch(refusal, refusal, fetched.data.status));',
    run: ["npx --no-install playwright test e2e/tracking.spec.ts -g 'ORDER_CONFLICT'"] },
  { id: 'E3 (departure 7.7)', what: 'no fetch after ORDER_INVALID_TRANSITION (only after ORDER_CONFLICT)', file: CANCEL,
    find: "(failure.code === 'ORDER_INVALID_TRANSITION' || failure.code === 'ORDER_CONFLICT')", repl: "failure.code === 'ORDER_CONFLICT'",
    run: ['npx --no-install playwright test e2e/orders.spec.ts e2e/tracking.spec.ts', 'cd apps/web && npx --no-install vitest run src/features/orders'] },
  { id: 'M6 under e2e', what: 'on a session change the new socket opens before the old one closes', file: 'apps/web/src/shared/realtime/realtime.ts',
    find: '    if (hub.live && hub.live.userId !== userId) close(hub);\n    if (!hub.live && userId !== null) hub.live = connect(hub, client, userId);',
    repl: '    const old = hub.live;\n    if (old && old.userId === userId) return;\n    hub.live = userId !== null ? connect(hub, client, userId) : null;\n    old?.socket.disconnect();',
    run: ["npx --no-install playwright test e2e/tracking.spec.ts -g 'next visitor'"] },
];

const only = process.argv.slice(2);
for (const m of MUTANTS.filter((x) => only.length === 0 || only.some((o) => x.id.startsWith(o)))) {
  const path = `${CLONE}/${m.file}`;
  const original = readFileSync(path, 'utf8');
  if (original.split(m.find).length !== 2) { appendFileSync(LOG, `\n## ${m.id} NOT APPLIED\n`); continue; }
  writeFileSync(path, original.replace(m.find, m.repl));
  try {
    appendFileSync(LOG, `\n## ${m.id}: ${m.what}\n${sh(`git diff -- ${m.file}`).out}`);
    waitLoad();
    const b = sh('npm run -s build -w @poke-life/web');
    appendFileSync(LOG, `web build exit ${b.status}\n`);
    for (const cmd of m.run) {
      waitLoad();
      const load = readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
      const r = sh(cmd);
      const lines = r.out.split('\n').filter((l) => /(✘|✓|passed|failed|flaky|Error:|expect\(|Expected|Received|›.*spec\.ts:\d+|×|Tests )/.test(l)).slice(0, 30).join('\n');
      appendFileSync(LOG, `$ ${cmd}   [load ${load}]\nexit ${r.status}\n${lines}\n`);
      console.log(`${m.id}: ${cmd.slice(0, 70)} exit ${r.status} ${(r.out.match(/\d+ (passed|failed)[^\n]*/g) ?? []).join(', ')}`);
    }
  } finally {
    writeFileSync(path, original);
  }
}
const rebuilt = sh('npm run -s build -w @poke-life/web');
console.log('web rebuilt from the head:', rebuilt.status, '| clone clean:', sh('git status --porcelain').out.trim() === '' ? 'yes' : 'NO');
