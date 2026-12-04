const S = 'apps/api/src/modules/orders/orders.service.ts';
const IP = 'npx vitest run --project int test/payments test/orders test/authz';
const FIND = '    const row = await this.snapshot((tx) => tx.order.findFirst({ where, include: orderInclude }));\n    if (!row) throw notFound();\n    return toOrderView(row);';
const PAGE_HEAD = '    const rows = await this.snapshot((tx) =>\n      tx.order.findMany({';
const TAIL = '        include: orderInclude,\n      }),\n    );\n    return rows.map(toOrderView);';
const REST = 'select: { lines: orderInclude.lines, events: orderInclude.events, payment: true }';
export default [
  { id: 'n01', what: 'find reads outside the snapshot', cmd: IP, edits: [[S, FIND, '    const row = await this.prisma.order.findFirst({ where, include: orderInclude });\n    if (!row) throw notFound();\n    return toOrderView(row);']] },
  { id: 'n02', what: 'page reads its rows, then their payments in a second snapshot', cmd: IP, edits: [[S, TAIL, `        include: { ...orderInclude, payment: false },
      }),
    );
    const payments = await this.snapshot((tx) =>
      tx.payment.findMany({ where: { orderId: { in: rows.map((row) => row.id) } } }),
    );
    return rows.map((row) =>
      toOrderView({ ...row, payment: payments.find((p) => p.orderId === row.id) ?? null } as never),
    );`]] },
  { id: 'n13', what: 'page reads outside any snapshot, as on main', cmd: IP, edits: [[S, PAGE_HEAD, '    const rows = await ((tx: Prisma.TransactionClient) =>\n      tx.order.findMany({'], [S, TAIL, '        include: orderInclude,\n      }))(this.prisma);\n    return rows.map(toOrderView);']] },
  { id: 'n14', what: 'find reads the order row first, outside, and its relations in a snapshot taken after that statement', cmd: IP, edits: [[S, FIND, `    const head = await this.prisma.order.findFirst({ where });
    if (!head) throw notFound();
    const rest = await this.snapshot((tx) =>
      tx.order.findUnique({ where: { id: head.id }, ${REST} }),
    );
    return toOrderView({ ...head, ...(rest ?? { lines: [], events: [], payment: null }) } as never);`]] },
  { id: 'n14b', what: 'page reads the order rows first, outside, and their relations in a snapshot taken after that statement', cmd: IP, edits: [[S, `${PAGE_HEAD}`, '    const heads = await ((tx: Prisma.TransactionClient) =>\n      tx.order.findMany({'], [S, TAIL, `      }))(this.prisma);
    const rest = await this.snapshot((tx) =>
      tx.order.findMany({ where: { id: { in: heads.map((h) => h.id) } }, ${REST.replace('select: {', 'select: { id: true,')} }),
    );
    return heads.map((h) => {
      const r = rest.find((x) => x.id === h.id);
      return toOrderView({ ...h, lines: r?.lines ?? [], events: r?.events ?? [], payment: r?.payment ?? null } as never);
    });`]] },
  { id: 'n15', what: 'page reads the events outside the snapshot', cmd: IP, edits: [[S, TAIL, `        include: { ...orderInclude, events: false },
      }),
    );
    const events = await this.prisma.orderEvent.findMany({
      where: { orderId: { in: rows.map((row) => row.id) } },
      orderBy: orderInclude.events.orderBy,
    });
    return rows.map((row) =>
      toOrderView({ ...row, events: events.filter((e) => e.orderId === row.id) } as never),
    );`]] },
];
