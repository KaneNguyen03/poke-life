import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
const clone = '/tmp/tmp.9aDz2G2xVL/clone';
const out = '/tmp/tmp.9aDz2G2xVL/logs/mutants';
mkdirSync(out, { recursive: true });
const AUTHZ = 'npx vitest run --project int test/authz/authz-matrix.int.test.ts';
const PC = 'apps/api/src/modules/payments/payments.controller.ts';
const MT = 'apps/api/test/authz/authz-matrix.int.test.ts';
const END = '    return this.payments.simulate(actor, params.orderId, body.outcome);\n  }\n}';
const NEW_ROUTE = `${END.slice(0, -2)}

  @Post(':orderId/qa-unlimited')
  @HttpCode(200)
  @Policy.owner('order')
  qaUnlimited(
    @CurrentActor() actor: Actor,
    @Param() params: SimulatePaymentParams,
    @Body() body: SimulatePaymentBody,
  ): Promise<OrderView> {
    return this.payments.simulate(actor, params.orderId, body.outcome);
  }
}`;
const ROW = `  ...PAYMENT_ROWS,
  {
    route: 'POST /payments/:orderId/qa-unlimited',
    path: '/payments/00000000-0000-4000-8000-0000000008ff/qa-unlimited',
    body: { outcome: 'succeed' },
    expect: { anon: 401, customerA: 404, customerB: 404, realAdmin: 404, sandbox1Admin: 404, sandbox2Admin: 404, sandbox1Customer: 404, sandbox2Customer: 404 },
  },
`;
const list = [
  { id: 'r1-q10', what: "q10 again: @RateLimit('writes') removed from simulate", edits: [[PC, "  @RateLimit('writes')\n", '']], cmd: AUTHZ },
  { id: 'r2-cancel', what: "@RateLimit('writes') removed from POST /orders/:id/cancel", edits: [['apps/api/src/modules/orders/orders.controller.ts', "  @Policy.owner('order')\n  @RateLimit('writes')\n  cancel(", "  @Policy.owner('order')\n  cancel("]], cmd: AUTHZ },
  { id: 'r3-class', what: "simulate's limit class changed from writes to signIn (10/min per IP)", edits: [[PC, "@RateLimit('writes')", "@RateLimit('signIn')"]], cmd: AUTHZ },
  { id: 'r4-raised', what: 'writes limit raised from 60 to 600 per minute', edits: [['apps/api/src/modules/http/rate-limiter.ts', "writes: { limit: 60, windowMs: 60_000, by: 'user' },", "writes: { limit: 600, windowMs: 60_000, by: 'user' },"]], cmd: `npx vitest run --project unit src/modules/http; a=$?; ${AUTHZ}; b=$?; exit $((a|b))` },
  { id: 'r5a-new-route', what: 'a new write route with no limit, no matrix row', edits: [[PC, END, NEW_ROUTE]], cmd: `${AUTHZ}; a=$?; ${AUTHZ} -t 'keeps the writes limit'; b=$?; echo "whole file exit $a, limits test alone exit $b"; exit $a` },
  { id: 'r5b-new-route-with-row', what: 'a new write route with no limit, plus the matrix row the matrix demands', edits: [[PC, END, NEW_ROUTE], [MT, '  ...PAYMENT_ROWS,\n', ROW]], cmd: AUTHZ },
];
const only = process.argv.slice(2);
for (const m of list) {
  if (only.length && !only.includes(m.id)) continue;
  while (Number(readFileSync('/proc/loadavg', 'utf8').split(' ')[0]) > 4) execSync('sleep 15');
  let ok = true;
  for (const [file, from, to] of m.edits) {
    const p = `${clone}/${file}`; const s = readFileSync(p, 'utf8');
    if (s.split(from).length !== 2) { ok = false; appendFileSync(`${out}/summary.tsv`, `${m.id}\tNOT APPLIED in ${file}\n`); break; }
    writeFileSync(p, s.replace(from, to));
  }
  if (ok) {
    const diff = execSync(`git -C ${clone} diff`, { encoding: 'utf8' });
    const load = readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
    const r = spawnSync('bash', ['-c', `cd ${clone}/apps/api && ${m.cmd}`], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 900_000 });
    const clean = ((r.stdout ?? '') + (r.stderr ?? '')).replace(/\x1b\[[0-9;]*m/g, '');
    writeFileSync(`${out}/${m.id}.log`, `# ${m.id}: ${m.what}\n# load at start ${load}\n# cmd: ${m.cmd}\n# exit ${r.status}\n${diff}\n----- output -----\n${clean}`);
    const failed = [...new Set([...clean.matchAll(/(?:FAIL|×)\s+.*?>\s(.+)$/gm)].map((x) => x[1].trim()))].slice(0, 3).join(' || ');
    appendFileSync(`${out}/summary.tsv`, `${m.id}\t${r.status === 0 ? 'SURVIVED' : `KILLED (exit ${r.status})`}\t${failed}\t${m.what}\n`);
    console.log(m.id, r.status);
  }
  execSync(`git -C ${clone} checkout -- .`);
}
