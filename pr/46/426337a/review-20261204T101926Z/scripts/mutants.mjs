const S = 'apps/api/src/modules/orders/orders.service.ts';
const ST = 'apps/api/src/modules/orders/payment-step.ts';
const IP = 'npx vitest run --project int test/payments test/orders test/authz';
const UNIT = 'npx vitest run --project unit src/modules/payments src/modules/orders';
const TAIL = '        include: orderInclude,\n      }),\n    );\n    return rows.map(toOrderView);';
export default [
  { id: 'n01', what: 'find reads outside the snapshot', cmd: IP, edits: [[S, 'const row = await this.snapshot((tx) => tx.order.findFirst({ where, include: orderInclude }));', 'const row = await this.prisma.order.findFirst({ where, include: orderInclude });']] },
  { id: 'n02', what: 'page reads its rows, then their payments in a second snapshot', cmd: IP, edits: [[S, TAIL, `        include: { ...orderInclude, payment: false },
      }),
    );
    const payments = await this.snapshot((tx) =>
      tx.payment.findMany({ where: { orderId: { in: rows.map((row) => row.id) } } }),
    );
    return rows.map((row) =>
      toOrderView({ ...row, payment: payments.find((p) => p.orderId === row.id) ?? null } as never),
    );`]] },
  { id: 'n13', what: 'page reads outside any snapshot (as on main)', cmd: IP, edits: [[S, '    const rows = await this.snapshot((tx) =>\n      tx.order.findMany({', '    const rows = await ((tx: Prisma.TransactionClient) =>\n      tx.order.findMany({'], [S, TAIL, '        include: orderInclude,\n      }))(this.prisma);\n    return rows.map(toOrderView);']] },
  { id: 'n07', what: "N5's check lets admin send a card outcome", cmd: UNIT, edits: [[ST, "(actor === 'system' && CARD_OUTCOME_TARGETS[cardOutcome] === to)", "((actor === 'system' || actor === 'admin') && CARD_OUTCOME_TARGETS[cardOutcome] === to)"]] },
];
