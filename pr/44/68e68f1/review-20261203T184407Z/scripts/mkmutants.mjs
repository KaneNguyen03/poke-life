const UP = 'npx vitest run --project unit src/modules/payments src/modules/orders';
const IP = 'npx vitest run --project int test/payments test/orders test/authz';
const BOTH = `${UP}; a=$?; ${IP}; b=$?; exit $((a|b))`;
const S = 'apps/api/src/modules/orders/orders.service.ts';
const P = 'apps/api/src/modules/payments/payments.service.ts';
const C = 'apps/api/src/modules/payments/payments.controller.ts';
const E = 'apps/api/src/modules/payments/payment-expiry.ts';
const H = 'apps/api/src/modules/payments/payment-expiry.scheduler.ts';
const ST = 'apps/api/src/modules/orders/payment-step.ts';
const OP = 'apps/api/src/modules/orders/order-placement.ts';
const PRE = `    const order = await this.prisma.$transaction(
      (tx) =>
        tx.order.findFirst({
          where: { ...event.where, id: event.orderId },
          select: {
            status: true,
            version: true,
            payment: { select: { method: true, status: true } },
          },
        }),
      { isolationLevel: 'RepeatableRead' },
    );`;
const TWO = `    const head = await this.prisma.$transaction((tx) =>
      tx.order.findFirst({
        where: { ...event.where, id: event.orderId },
        select: { status: true, version: true },
      }),
    );
    const order = head && {
      ...head,
      payment: await this.prisma.$transaction((tx) =>
        tx.payment.findUnique({
          where: { orderId: event.orderId },
          select: { method: true, status: true },
        }),
      ),
    };`;
const m = (id, what, file, from, to, cmd = BOTH) => ({ id, what, file, from, to, cmd });
const hash = (field) => m(`k03-${field}`, `#38 k03: request hash ignores ${field}`, OP, 'const hash = requestHash(body);', `const hash = requestHash({ ...body, ${field}: undefined });`, 'npx vitest run --project int test/orders/orders.idempotency.int.test.ts');
const list = [
  m('q01', 'payment updateMany not conditional on the status read', S, 'where: { orderId: event.orderId, status: payment.status },', 'where: { orderId: event.orderId },'),
  m('q02', 'pre-read REPEATABLE READ dropped (one READ COMMITTED transaction)', S, "{ isolationLevel: 'RepeatableRead' }", '{}'),
  m('q03', 'order and payment pre-read in two transactions', S, PRE, TWO),
  m('q04', 'where: { userId } dropped from the simulate applyEvent call only (lookup kept)', P, '      where: { userId: actor.userId },\n    });', '      where: {},\n    });'),
  m('q05', 'cardOutcome honoured for the owner actor (owner cancel sends CARD_DECLINED)', S, "      actor: 'owner',\n      actorId: actor.userId,", "      actor: 'owner',\n      cardOutcome: 'CARD_DECLINED',\n      actorId: actor.userId,"),
  m('q06', 'expiry selects cash orders too (method filter dropped)', E, "        method: 'SIMULATED_CARD',\n", ''),
  m('q07', 'expiry selects orders not in AWAITING_PAYMENT (order status filter dropped)', E, "order: { status: 'AWAITING_PAYMENT', createdAt: { lt: cutoff } }", 'order: { createdAt: { lt: cutoff } }'),
  m('q08', 'expiry uses Date.now() in place of the Clock', E, 'this.clock.now().getTime()', 'Date.now()'),
  m('q09', '@HttpCode(200) removed from the route', C, '  @HttpCode(200)\n', ''),
  m('q10', "@RateLimit('writes') removed from the route", C, "  @RateLimit('writes')\n", ''),
  m('q11', "scheduler's in-flight guard removed", H, '    if (this.running) return;\n', ''),
  m('q12', 'onModuleDestroy does not await the run', H, '    await this.running;', '    void this.running;'),
  m('q13', 'simulate body schema made non-strict', 'packages/contracts/src/payments.ts', 'export const simulatePaymentBodySchema = z.strictObject({', 'export const simulatePaymentBodySchema = z.object({'),
  m('q14', 'ownership dropped from the simulate pre-check only (applyEvent keeps userId)', P, '      where: { orderId, order: { userId: actor.userId } },', '      where: { orderId },'),
  m('q15', "simulate pre-check without the PENDING test (method only)", P, "if (payment.method !== 'SIMULATED_CARD' || payment.status !== 'PENDING')", "if (payment.method !== 'SIMULATED_CARD')"),
  m('q16', 'scheduler timer not unref()ed', H, '    this.timer.unref();\n', ''),
  m('q17', "PAID_STAGES without DELIVERED", ST, "  'DELIVERED',\n];", '];'),
  m('q18', 'expiry cutoff 14 minutes', E, 'export const PAYMENT_EXPIRY_MS = 15 * 60_000;', 'export const PAYMENT_EXPIRY_MS = 14 * 60_000;'),
  m('q19', 'CASH_COLLECTED on delivery for any method', ST, "if (to === 'DELIVERED' && method === 'CASH_ON_DELIVERY') return 'CASH_COLLECTED';", "if (to === 'DELIVERED') return 'CASH_COLLECTED';"),
  m('q20', 'route policy owner(order) -> authenticated', C, "  @Policy.owner('order')", '  @Policy.authenticated()'),
  m('q21', 'payment update miss not treated as a conflict', S, '      if (paid.count === 0) throw conflict();\n', ''),
  m('q22', 'card rule: refund-after-cancel branch removed', ST, "  if (to === 'CANCELLED' && PAID_STAGES.includes(from)) return next === 'REFUNDED';\n", ''),
  m('q23', 'expiry run passes the expiry as CARD_DECLINED (FAILED, not VOIDED)', E, "          actor: 'system',\n          actorId: null,", "          actor: 'system',\n          cardOutcome: 'CARD_DECLINED',\n          actorId: null,"),
  hash('address'), hash('expectedTotalVnd'), hash('note'), hash('paymentMethod'),
  m('k16', '#38 k16: transition event written with this.prisma, not tx', S, '      await tx.orderEvent.create({', '      await this.prisma.orderEvent.create({', 'npx vitest run --project int test/orders/orders.transitions.int.test.ts'),
  m('g-matrix', 'gate: payment rows removed from the authz matrix', 'apps/api/test/authz/authz-matrix.int.test.ts', '  ...PAYMENT_ROWS,\n', '', 'npx vitest run --project int test/authz/authz-matrix.int.test.ts'),
  m('j-lint', 'job lint: an unused variable in payments.service.ts', P, 'const OUTCOMES = {', 'const unusedQa = 1;\nconst OUTCOMES = {', 'npx eslint src/modules/payments --max-warnings 0'),
  m('j-typecheck', "job typecheck: OUTCOMES.succeed.to = 'PAID'", P, "succeed: { to: 'PLACED', cardOutcome: 'CARD_PAID' },", "succeed: { to: 'PAID', cardOutcome: 'CARD_PAID' },", 'npx tsc -p tsconfig.json --noEmit'),
  m('j-unit', "job unit: the decline row expects VOIDED", 'apps/api/src/modules/orders/payment-step.test.ts', "'CARD_DECLINED', 'FAILED'],", "'CARD_DECLINED', 'VOIDED'],", 'npx vitest run --project unit src/modules/orders/payment-step.test.ts'),
  m('j-build', 'job build: a broken import in payments.module.ts', 'apps/api/src/modules/payments/payments.module.ts', "from './payment-expiry.js';", "from './payment-expiry-gone.js';", 'npx tsc -p tsconfig.build.json --noEmit'),
];
console.log(JSON.stringify(list, null, 1));
