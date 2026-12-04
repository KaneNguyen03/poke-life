import subprocess
import sys
from pathlib import Path

ROOT = Path('/home/ubuntu/orca/workspaces/poke-life/pr8-payments')
LOG = Path(sys.argv[1])
STAGE = sys.argv[2]
ONLY = set(sys.argv[3:])
STEP = '/tmp/tmp.N5uZMjuWSE/step.sh'
SVC = 'apps/api/src/modules/orders/orders.service.ts'

PAGE_OPEN = "    const rows = await this.snapshot((tx) =>\n      tx.order.findMany({"
PAGE_CLOSE = "        include: orderInclude,\n      }),\n    );\n    return rows.map(toOrderView);"
PAGE = PAGE_OPEN + """
        where: { ...where, ...(page.cursor === undefined ? {} : { number: { lt: page.cursor } }) },
        orderBy: { number: 'desc' },
        take: page.limit,
""" + PAGE_CLOSE

MUTANTS = {
    'n01-find-outside-snapshot': [
        (SVC, "const row = await this.snapshot((tx) => tx.order.findFirst({ where, include: orderInclude }));",
              "const row = await this.prisma.order.findFirst({ where, include: orderInclude });"),
    ],
    'n02-page-two-snapshots': [
        (SVC, PAGE, PAGE_OPEN + """
        where: { ...where, ...(page.cursor === undefined ? {} : { number: { lt: page.cursor } }) },
        orderBy: { number: 'desc' },
        take: page.limit,
        include: { lines: orderInclude.lines, events: orderInclude.events },
      }),
    );
    const payments = await this.snapshot((tx) =>
      tx.payment.findMany({ where: { orderId: { in: rows.map((row) => row.id) } } }),
    );
    return rows.map((row) =>
      toOrderView({ ...row, payment: payments.find((p) => p.orderId === row.id) ?? null }),
    );"""),
    ],
    'n13-page-outside-snapshot': [
        (SVC, PAGE, """    const rows = await this.prisma.order.findMany({
      where: { ...where, ...(page.cursor === undefined ? {} : { number: { lt: page.cursor } }) },
      orderBy: { number: 'desc' },
      take: page.limit,
      include: orderInclude,
    });
    return rows.map(toOrderView);"""),
    ],
}

COMMANDS = {
    'before': ('int', ['test/payments', 'test/orders', 'test/authz']),
    'after': ('int', ['test/orders/orders.transitions.int.test.ts', '-t', 'one snapshot']),
}

LOG.mkdir(parents=True, exist_ok=True)
for name, edits in MUTANTS.items():
    if ONLY and name not in ONLY:
        continue
    touched = sorted({path for path, _, _ in edits})
    saved = {path: (ROOT / path).read_text() for path in touched}
    try:
        for path, old, new in edits:
            text = (ROOT / path).read_text()
            if text.count(old) != 1:
                raise SystemExit(f'{name}: pattern not found once in {path}')
            (ROOT / path).write_text(text.replace(old, new))
        with open(LOG / f'{name}.diff', 'w') as out:
            subprocess.run(['git', 'diff', '--', *touched], cwd=ROOT, stdout=out)
        project, args = COMMANDS[STAGE]
        code = subprocess.run([STEP, str(LOG / f'{name}-{STAGE}.txt'), 'npx', 'vitest', 'run', '--project', project, *args], cwd=ROOT / 'apps/api').returncode
    finally:
        for path, text in saved.items():
            (ROOT / path).write_text(text)
    print(f'{name} {STAGE}: exit={code}', flush=True)
