import json, os, re, subprocess, sys, time

CLONE = '/tmp/tmp.NA5Cp9J0oJ/clone'
LOGS = '/tmp/tmp.NA5Cp9J0oJ/logs/mutations'
API = os.path.join(CLONE, 'apps/api')
TESTS = ['src/modules/orders', 'src/modules/http', 'src/openapi', 'test/orders', 'test/authz', 'test/demo']
os.makedirs(LOGS, exist_ok=True)

O = 'apps/api/src/modules/orders/'
T = 'apps/api/test/orders/'
EVENT_TX = 'await tx.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,'
EVENT_OUT = 'await this.prisma.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,'
MUTATIONS = [
    ('k02-version-dropped-from-updateMany', [(O + 'orders.service.ts',
     'where: { id: event.orderId, status: order.status, version: order.version },',
     'where: { id: event.orderId, status: order.status },')]),
    ('k03a-hash-ignores-address', [(O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, address: undefined });')]),
    ('k03b-hash-ignores-expectedTotal', [(O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, expectedTotalVnd: undefined });')]),
    ('k03c-hash-ignores-note', [(O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, note: undefined });')]),
    ('k03d-hash-ignores-paymentMethod', [(O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, paymentMethod: undefined });')]),
    ('k03e-hash-ignores-contactName', [(O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, contactName: undefined });')]),
    ('k03f-hash-ignores-phone', [(O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, phone: undefined });')]),
    ('k13-int4-bound-off-by-one', [(O + 'order-pricing.ts',
     'if (totals.totalVnd > INT4_MAX || totals.totalKcal > INT4_MAX)',
     'if (totals.totalVnd >= INT4_MAX || totals.totalKcal >= INT4_MAX)')]),
    ('k13b-int4-bound-plus-one', [(O + 'order-pricing.ts',
     'if (totals.totalVnd > INT4_MAX || totals.totalKcal > INT4_MAX)',
     'if (totals.totalVnd > INT4_MAX + 1 || totals.totalKcal > INT4_MAX)')]),
    ('k16-event-outside-transaction', [(O + 'orders.service.ts', EVENT_TX, EVENT_OUT)]),
    ('k16b-update-outside-transaction', [(O + 'orders.service.ts',
     'const { count } = await tx.order.updateMany({', 'const { count } = await this.prisma.order.updateMany({')]),
    ('k16c-k16-with-the-test-trigger-not-deferred', [(O + 'orders.service.ts', EVENT_TX, EVENT_OUT),
     (T + 'orders.transitions.int.test.ts', 'DEFERRABLE INITIALLY DEFERRED FOR EACH ROW', 'NOT DEFERRABLE FOR EACH ROW')]),
    ('k22-reason-not-trimmed', [(O + 'orders.service.ts',
     "const reason = event.reason?.trim() ?? '';", "const reason = event.reason ?? '';")]),
    ('c1-cleanup-ignores-expiry', [('apps/api/src/modules/demo/sandbox-cleanup.ts',
     'where: { expiresAt: { lt: cutoff }, id: { not: SEED_SANDBOX_ID } },',
     'where: { id: { not: SEED_SANDBOX_ID } },')]),
    ('c2-cleanup-ignores-expiry-and-seed', [('apps/api/src/modules/demo/sandbox-cleanup.ts',
     'where: { expiresAt: { lt: cutoff }, id: { not: SEED_SANDBOX_ID } },',
     'where: {},')]),
    ('c3-order-sandbox-null', [(O + 'order-placement.ts', 'sandboxId: user.sandboxId,', 'sandboxId: null,')]),
    ('c4-order-sandbox-from-seed', [(O + 'order-placement.ts', 'sandboxId: user.sandboxId,',
     "sandboxId: user.sandboxId === null ? null : '00000000-5eed-4000-8000-000000000001',")]),
]

only = sys.argv[1:]
results = []
for name, edits in MUTATIONS:
    if only and name not in only:
        continue
    while True:
        load = float(open('/proc/loadavg').read().split()[0])
        if load <= 4: break
        time.sleep(15)
    paths = []
    for path, old, new in edits:
        full = os.path.join(CLONE, path)
        src = open(full).read()
        assert src.count(old) == 1, f'{name}: pattern found {src.count(old)} times in {path}'
        open(full, 'w').write(src.replace(old, new))
        paths.append(path)
    diff = subprocess.run(['git', 'diff', '--', *paths], cwd=CLONE, capture_output=True, text=True).stdout
    t0 = time.time()
    run = subprocess.run(['npx', 'vitest', 'run', *TESTS], cwd=API, capture_output=True, text=True)
    out = re.sub(r'\x1b\[[0-9;]*m', '', run.stdout + run.stderr)
    subprocess.run(['git', 'checkout', '--', *paths], cwd=CLONE, check=True)
    fails = sorted(set(m.strip() for m in re.findall(r'^\s*×\s+(.+?)(?:\s+\d+ms)?$', out, re.M)))
    summary = [l.strip() for l in out.splitlines() if re.match(r'\s*(Test Files|Tests)\s', l)]
    with open(os.path.join(LOGS, f'{name}.log'), 'w') as f:
        f.write(f'$ (cd apps/api && npx vitest run {" ".join(TESTS)})\n# load at start {load}\n{diff}\nexit={run.returncode}\n{out}')
    r = {'name': name, 'exit': run.returncode, 'secs': round(time.time() - t0), 'load': load, 'summary': summary, 'fails': fails[:8]}
    results.append(r)
    print(json.dumps(r), flush=True)
    status = subprocess.run(['git', 'status', '--short'], cwd=CLONE, capture_output=True, text=True).stdout
    assert status.strip() == '', f'clone not clean after {name}: {status}'
with open(os.path.join(LOGS, 'results.jsonl'), 'a') as f:
    for r in results: f.write(json.dumps(r) + '\n')
