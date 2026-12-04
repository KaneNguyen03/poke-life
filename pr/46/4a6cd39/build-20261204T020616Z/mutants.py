import subprocess
import sys
from pathlib import Path

ROOT = Path('/home/ubuntu/orca/workspaces/poke-life/pr8-payments')
LOG = Path('/tmp/tmp.24ocVcgngA/mutants')
STEP = '/tmp/tmp.24ocVcgngA/step.sh'
ONLY = set(sys.argv[1:])
SVC = 'apps/api/src/modules/orders/orders.service.ts'
STEPF = 'apps/api/src/modules/orders/payment-step.ts'
EXP = 'apps/api/src/modules/payments/payment-expiry.ts'
ME = 'apps/api/src/modules/users/users.controller.ts'
DEMO = 'apps/api/src/modules/demo/demo.controller.ts'
PAYC = 'apps/api/src/modules/payments/payments.controller.ts'
MATRIX = 'apps/api/test/authz/authz-matrix.int.test.ts'
TRANSITIONS = 'test/orders/orders.transitions.int.test.ts'
EXPIRY = 'test/payments/payments.expiry.int.test.ts'

MUTANTS = [
    ('n1a-find-without-snapshot', [
        (SVC, "const row = await this.snapshot((tx) => tx.order.findFirst({ where, include: orderInclude }));",
              "const row = await this.prisma.order.findFirst({ where, include: orderInclude });"),
    ], 'int', [TRANSITIONS, '-t', 'one snapshot']),
    ('n1a-page-without-snapshot', [
        (SVC, "    const rows = await this.snapshot((tx) =>\n      tx.order.findMany({",
              "    const rows = await ((tx: Prisma.TransactionClient) =>\n      tx.order.findMany({"),
        (SVC, "        include: orderInclude,\n      }),\n    );\n    return rows.map(toOrderView);",
              "        include: orderInclude,\n      }))(this.prisma);\n    return rows.map(toOrderView);"),
    ], 'int', [TRANSITIONS, '-t', 'one snapshot']),
    ('n1b-timeout-not-mapped', [
        (SVC, "        throw isExpiredTransaction(error) ? conflict() : error;", "        throw error;"),
    ], 'int', [TRANSITIONS, '-t', '5 s transaction limit']),
    ('n4-read-back-after-commit', [
        (SVC, "        return toOrderView(\n          await tx.order.findUniqueOrThrow({ where: { id: event.orderId }, include: orderInclude }),\n        );\n      })\n      .catch((error: unknown) => {\n        throw isExpiredTransaction(error) ? conflict() : error;\n      });",
              "      })\n      .catch((error: unknown) => {\n        throw isExpiredTransaction(error) ? conflict() : error;\n      })\n      .then(() => this.find({ id: event.orderId }));"),
    ], 'int', [EXPIRY, '-t', 'counts a cancel that committed']),
    ('n4-log-free-text', [
        (EXP, "orderId=${orderId} ${skipFields(error)}`", "orderId=${orderId} ${skipFields(error)} ${String(error)}`"),
    ], 'int', [EXPIRY, '-t', 'logs its order id']),
    ('n5-card-outcome-unchecked', [
        (STEPF, "if (next === null || !fitsCardOutcome(step) || !keepsCardRule(step, next))",
                "if (next === null || !keepsCardRule(step, next))"),
    ], 'unit', ['src/modules/orders/payment-step.test.ts']),
    ('n8-patch-me-unlimited', [
        (ME, "  @Patch()\n  @RateLimit('writes')\n", "  @Patch()\n"),
    ], 'int', ['test/authz/authz-matrix.int.test.ts', '-t', 'changes state']),
    ('n8-r5b-new-route-unlimited', [
        (PAYC, "import { Policy }", "import { AppError } from '../../common/app-error.js';\nimport { Policy }"),
        (PAYC, "  @Post(':orderId/simulate')",
               "  @Post(':orderId/qa-unlimited')\n  @Policy.owner('order')\n  qaUnlimited(): never {\n    throw new AppError('NOT_FOUND', 'No such order.');\n  }\n\n  @Post(':orderId/simulate')"),
        (MATRIX, "const ROWS: MatrixRow[] = [\n",
                 "const ROWS: MatrixRow[] = [\n  { route: 'POST /payments/:orderId/qa-unlimited', path: '/payments/00000000-0000-4000-8000-000000000999/qa-unlimited', expect: { ...all(404), anon: 401 } },\n"),
    ], 'int', ['test/authz/authz-matrix.int.test.ts']),
]

LOG.mkdir(exist_ok=True)
summary = []
for name, edits, project, args in MUTANTS:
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
        code = subprocess.run([STEP, str(LOG / f'{name}.txt'), 'npx', 'vitest', 'run', '--project', project, *args], cwd=ROOT / 'apps/api').returncode
    finally:
        for path, text in saved.items():
            (ROOT / path).write_text(text)
    line = f'{name}: exit={code}'
    summary.append(line)
    print(line, flush=True)
(LOG / 'summary.txt').write_text('\n'.join(summary) + '\n')
