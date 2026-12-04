const UP = 'npx vitest run --project unit src/modules/payments src/modules/orders';
const IP = 'npx vitest run --project int test/payments test/orders test/authz';
const BOTH = `${UP}; a=$?; ${IP}; b=$?; exit $((a|b))`;
const S = 'apps/api/src/modules/orders/orders.service.ts';
const E = 'apps/api/src/modules/payments/payment-expiry.ts';
const ST = 'apps/api/src/modules/orders/payment-step.ts';
const OP = 'apps/api/src/modules/orders/order-placement.ts';
const PC = 'apps/api/src/modules/payments/payments.controller.ts';
const MT = 'apps/api/test/authz/authz-matrix.int.test.ts';
const PRE = `    const order = await this.snapshot((tx) =>
      tx.order.findFirst({
        where: { ...event.where, id: event.orderId },
        select: {
          status: true,
          version: true,
          payment: { select: { method: true, status: true } },
        },
      }),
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
const PAGE = `        include: orderInclude,
      }),
    );
    return rows.map(toOrderView);`;
const PAGE2 = `        include: { ...orderInclude, payment: false },
      }),
    );
    const payments = await this.snapshot((tx) =>
      tx.payment.findMany({ where: { orderId: { in: rows.map((row) => row.id) } } }),
    );
    return rows.map((row) =>
      toOrderView({ ...row, payment: payments.find((p) => p.orderId === row.id) ?? null } as never),
    );`;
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
const m = (id, what, edits, cmd = BOTH) => ({ id, what, edits, cmd });
const hash = (field) => m(`k03-${field}`, `#38 k03: request hash ignores ${field}`, [[OP, 'const hash = requestHash(body);', `const hash = requestHash({ ...body, ${field}: undefined });`]], 'npx vitest run --project int test/orders/orders.idempotency.int.test.ts');
const list = [
  m('n01', 'find reads outside the snapshot', [[S, 'const row = await this.snapshot((tx) => tx.order.findFirst({ where, include: orderInclude }));', 'const row = await this.prisma.order.findFirst({ where, include: orderInclude });']]),
  m('n02', 'page reads the rows and their payments in two snapshots', [[S, PAGE, PAGE2]]),
  m('n03', 'transition read-back moved after the commit', [[S, `        return toOrderView(
          await tx.order.findUniqueOrThrow({ where: { id: event.orderId }, include: orderInclude }),
        );
      })
      .catch(`, `        return null;
      })
      .then(() => this.find({ id: event.orderId }))
      .catch(`]]),
  m('n04a', 'P2028 mapped only on reads (the transition write is not mapped)', [[S, 'throw isExpiredTransaction(error) ? conflict() : error;', 'throw error;']]),
  m('n04b', 'P2028 mapped only on transitions (reads not mapped)', [[S, 'throw isExpiredTransaction(error) ? busy() : error;', 'throw error;']]),
  m('n04c', 'a read timeout answers 409 ORDER_CONFLICT, like a transition', [[S, 'throw isExpiredTransaction(error) ? busy() : error;', 'throw isExpiredTransaction(error) ? conflict() : error;']]),
  m('n05', 'the job counts an order before its cancel commits', [[E, '      try {\n        await this.orders.applyEvent({', '      try {\n        expired += 1;\n        await this.orders.applyEvent({'], [E, '        });\n        expired += 1;\n      } catch', '        });\n      } catch']]),
  m('n06', 'the skip line also logs the error message', [[E, 'return `code=${code} error=${kind}`;', "return `code=${code} error=${kind} message=${error instanceof Error ? error.message : ''}`;"]]),
  m('n06b', 'the skip line logs the message of an AppError only', [[E, 'return `code=${code} error=${kind}`;', "return `code=${code} error=${kind}${error instanceof AppError ? ` ${error.message}` : ''}`;"]]),
  m('n07', "N5's actor check skipped for admin", [[ST, "(actor === 'system' && CARD_OUTCOME_TARGETS[cardOutcome] === to)", "((actor === 'system' || actor === 'admin') && CARD_OUTCOME_TARGETS[cardOutcome] === to)"]]),
  m('n07b', "N5's actor check skipped for owner", [[ST, "(actor === 'system' && CARD_OUTCOME_TARGETS[cardOutcome] === to)", "((actor === 'system' || actor === 'owner') && CARD_OUTCOME_TARGETS[cardOutcome] === to)"]]),
  m('n07c', "N5's target check dropped (any target for system)", [[ST, "(actor === 'system' && CARD_OUTCOME_TARGETS[cardOutcome] === to)", "actor === 'system'"]]),
  m('n08', 'an exception added silently to the N8 list (cancel route loses its limit)', [[MT, "  'POST /bowls/quote': {", "  'POST /orders/:id/cancel': { limit: 'none', why: 'qa' },\n  'POST /bowls/quote': {"], ['apps/api/src/modules/orders/orders.controller.ts', "  @Policy.owner('order')\n  @RateLimit('writes')\n  cancel(", "  @Policy.owner('order')\n  cancel("]], 'npx vitest run --project int test/authz/authz-matrix.int.test.ts'),
  m('n09', 'r5b: a new write route with no limit, plus its matrix row', [[PC, END, NEW_ROUTE], [MT, '  ...PAYMENT_ROWS,\n', ROW]], 'npx vitest run --project int test/authz/authz-matrix.int.test.ts'),
  m('n10', 'the pool path: pool connect timeout raised from 1 s to 5 s (starved calls then reach P2028)', [['apps/api/src/modules/prisma/prisma.service.ts', 'connectionTimeoutMillis: 1000,', 'connectionTimeoutMillis: 5000,']], `${BOTH.replace('exit $((a|b))', 'npx vitest run --project unit src/modules/prisma src/health; c=$?; exit $((a|b|c))')}`),
  m('n11', 'P2034 (deadlock) also mapped to 409/503', [[S, "error.code === 'P2028';", "(error.code === 'P2028' || error.code === 'P2034');"]]),
  m('n12', 'read snapshots in READ COMMITTED (isolation dropped)', [[S, ".$transaction(read, { isolationLevel: 'RepeatableRead' })", '.$transaction(read)']]),
  m('q02', 'pre-read in one READ COMMITTED transaction', [[S, 'const order = await this.snapshot((tx) =>', 'const order = await this.prisma.$transaction((tx) =>']]),
  m('q03', 'pre-read in two transactions', [[S, PRE, TWO]]),
  m('q10', "@RateLimit('writes') removed from simulate", [[PC, "  @RateLimit('writes')\n", '']], 'npx vitest run --project int test/authz/authz-matrix.int.test.ts'),
  m('k16', '#38 k16: transition event written with this.prisma, not tx', [[S, '        await tx.orderEvent.create({', '        await this.prisma.orderEvent.create({']], 'npx vitest run --project int test/orders/orders.transitions.int.test.ts'),
  hash('address'), hash('expectedTotalVnd'), hash('note'), hash('paymentMethod'),
];
console.log(JSON.stringify(list, null, 1));
