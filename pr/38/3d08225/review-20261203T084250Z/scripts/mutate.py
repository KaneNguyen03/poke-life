import json, os, re, subprocess, sys, time

CLONE = '/tmp/tmp.3lPTC7n9tG/clone'
LOGS = '/tmp/tmp.3lPTC7n9tG/logs/mutations'
API = os.path.join(CLONE, 'apps/api')
TESTS = ['src/modules/orders', 'src/modules/http', 'src/openapi', 'test/orders', 'test/authz', 'test/demo']

O = 'apps/api/src/modules/orders/'
MUTATIONS = [
    ('k01-transaction-removed', O + 'order-placement.ts',
     'await this.prisma.$transaction((tx) => this.write(tx, draft))',
     'await this.write(this.prisma as unknown as Prisma.TransactionClient, draft)'),
    ('k02-version-dropped-from-updateMany', O + 'orders.service.ts',
     'where: { id: event.orderId, status: order.status, version: order.version },',
     'where: { id: event.orderId, status: order.status },'),
    ('k02b-version-and-status-dropped', O + 'orders.service.ts',
     'where: { id: event.orderId, status: order.status, version: order.version },',
     'where: { id: event.orderId },'),
    ('k03a-hash-ignores-address', O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, address: undefined });'),
    ('k03b-hash-ignores-expectedTotal', O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, expectedTotalVnd: undefined });'),
    ('k03c-hash-ignores-note', O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, note: undefined });'),
    ('k03d-hash-ignores-paymentMethod', O + 'order-placement.ts',
     'const hash = requestHash(body);', 'const hash = requestHash({ ...body, paymentMethod: undefined });'),
    ('k04a-owner-get-without-userId', O + 'orders.service.ts',
     'return this.find({ id: orderId, userId: actor.userId });', 'return this.find({ id: orderId });'),
    ('k04b-owner-cancel-without-userId', O + 'orders.service.ts',
     "actorId: actor.userId,\n      where: { userId: actor.userId },", "actorId: actor.userId,\n      where: {},"),
    ('k04c-owner-list-without-userId', O + 'orders.service.ts',
     'return this.page({ userId: actor.userId }, page);', 'return this.page({}, page);'),
    ('k05-scopeFor-bypassed-on-admin-list', O + 'orders.service.ts',
     "return this.page({ ...scopeFor(actor, 'read'), ...(status ? { status } : {}) }, page);",
     'return this.page({ ...(status ? { status } : {}) }, page);'),
    ('k06a-delivery-fee-twice-in-total', O + 'order-pricing.ts',
     'totalVnd: subtotalVnd + DELIVERY_FEE_VND,', 'totalVnd: subtotalVnd + 2 * DELIVERY_FEE_VND,'),
    ('k06b-delivery-fee-also-in-subtotal', O + 'order-pricing.ts',
     'const subtotalVnd = sumOf(lines, (line) => line.unitPriceVnd);',
     'const subtotalVnd = sumOf(lines, (line) => line.unitPriceVnd) + DELIVERY_FEE_VND;'),
    ('k07-bowl-fee-added-again', O + 'order-pricing.ts',
     'unitPriceVnd: quote.priceVnd,', 'unitPriceVnd: quote.priceVnd + 30_000,'),
    ('k08-reason-check-removed', O + 'orders.service.ts',
     "if (reason === '' && transitionRequiresReason(order.status, event.to))",
     "if (reason === '' && transitionRequiresReason(order.status, event.to) && false)"),
    ('k09-transition-uses-read-scope', O + 'orders.service.ts',
     "const writeScope = scopeFor(actor, 'write');", "const writeScope = scopeFor(actor, 'read');"),
    ('k10-order-sandbox-null', O + 'order-placement.ts',
     'sandboxId: user.sandboxId,', 'sandboxId: null,'),
    ('k11-payment-amount-is-subtotal', O + 'order-placement.ts',
     'amountVnd: totals.totalVnd,', 'amountVnd: totals.subtotalVnd,'),
    ('k12-int4-bound-removed', O + 'order-pricing.ts',
     'if (totals.totalVnd > INT4_MAX || totals.totalKcal > INT4_MAX)',
     'if (totals.totalVnd > INT4_MAX * 4 || totals.totalKcal > INT4_MAX * 4)'),
    ('k13-int4-bound-off-by-one', O + 'order-pricing.ts',
     'if (totals.totalVnd > INT4_MAX || totals.totalKcal > INT4_MAX)',
     'if (totals.totalVnd >= INT4_MAX || totals.totalKcal >= INT4_MAX)'),
    ('k14-owner-cancel-as-admin-actor', O + 'orders.service.ts',
     "to: 'CANCELLED',\n      actor: 'owner',", "to: 'CANCELLED',\n      actor: 'admin',"),
    ('k15-transition-event-not-written', O + 'orders.service.ts',
     'await tx.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,',
     'if (false) await tx.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,'),
    ('k16-event-outside-transaction', O + 'orders.service.ts',
     'await tx.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,',
     'await this.prisma.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,'),
    ('k17-ingredient-snapshot-price-from-kcal', O + 'order-pricing.ts',
     'return [{ ingredientId: ingredient.id, portions, kcalPerPortion, priceVnd }];',
     'return [{ ingredientId: ingredient.id, portions, kcalPerPortion, priceVnd: kcalPerPortion }];'),
    ('k18-status-filter-ignored', O + 'orders.service.ts',
     "...(status ? { status } : {}) }, page);", "...(status ? {} : {}) }, page);"),
    ('k19-unavailable-product-accepted', O + 'order-pricing.ts',
     'if (!product.isAvailable)', 'if (!product.isAvailable && false)'),
    ('k20-cart-stale-totals-dropped', 'apps/api/src/modules/http/problem.filter.ts',
     '...(totals ? { totals } : {}),', ''),
    ('k21-hash-key-order-not-canonical', O + 'request-hash.ts',
     '.update(JSON.stringify(withSortedKeys(body)))', '.update(JSON.stringify(body))'),
    ('k22-reason-not-trimmed', O + 'orders.service.ts',
     "const reason = event.reason?.trim() ?? '';", "const reason = event.reason ?? '';"),
    ('k23-reason-trim-removed-in-contract', 'packages/contracts/src/orders.ts',
     "reason: text(0, 500).optional(),", "reason: z.string().max(500).optional(),"),
]

only = sys.argv[1:]
results = []
for name, path, old, new in MUTATIONS:
    if only and name not in only:
        continue
    while True:
        load = float(open('/proc/loadavg').read().split()[0])
        if load <= 4: break
        time.sleep(15)
    full = os.path.join(CLONE, path)
    src = open(full).read()
    assert src.count(old) == 1, f'{name}: pattern found {src.count(old)} times'
    open(full, 'w').write(src.replace(old, new))
    diff = subprocess.run(['git', 'diff', '--', path], cwd=CLONE, capture_output=True, text=True).stdout
    t0 = time.time()
    run = subprocess.run(['npx', 'vitest', 'run', *TESTS], cwd=API, capture_output=True, text=True)
    out = re.sub(r'\x1b\[[0-9;]*m', '', run.stdout + run.stderr)
    subprocess.run(['git', 'checkout', '--', path], cwd=CLONE, check=True)
    fails = sorted(set(m.strip() for m in re.findall(r'^\s*(?:×|FAIL)\s+(.+?)(?:\s+\d+ms)?$', out, re.M)))
    summary = [l.strip() for l in out.splitlines() if re.match(r'\s*(Test Files|Tests)\s', l)]
    with open(os.path.join(LOGS, f'{name}.log'), 'w') as f:
        f.write(f'$ (cd apps/api && npx vitest run {" ".join(TESTS)})\n# load at start {load}\n{diff}\nexit={run.returncode}\n{out}')
    r = {'name': name, 'exit': run.returncode, 'secs': round(time.time() - t0), 'summary': summary, 'fails': fails[:6]}
    results.append(r)
    print(json.dumps(r), flush=True)
    status = subprocess.run(['git', 'status', '--short'], cwd=CLONE, capture_output=True, text=True).stdout
    assert status.strip() == '', f'clone not clean after {name}: {status}'
with open(os.path.join(LOGS, 'results.jsonl'), 'a') as f:
    for r in results: f.write(json.dumps(r) + '\n')
