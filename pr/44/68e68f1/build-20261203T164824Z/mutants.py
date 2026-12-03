import subprocess
import sys
from pathlib import Path

REPO = Path('/home/ubuntu/orca/workspaces/poke-life/pr8-payments')
LOG = Path(sys.argv[1])
ONLY = set(sys.argv[2:])
STEP = '/tmp/tmp.OB4h821085/step.sh'

SVC = 'apps/api/src/modules/orders/orders.service.ts'
STEPF = 'apps/api/src/modules/orders/payment-step.ts'
PAY = 'apps/api/src/modules/payments/payments.service.ts'
EXP = 'apps/api/src/modules/payments/payment-expiry.ts'
SCH = 'apps/api/src/modules/payments/payment-expiry.scheduler.ts'
MATRIX = 'apps/api/test/authz/authz-matrix.int.test.ts'

MUTANTS = [
    ('m1-decline-voids', [
        (STEPF, "  if (cardOutcome) return cardOutcome;", "  if (cardOutcome === 'CARD_PAID') return cardOutcome;"),
    ], 'unit', ['src/modules/orders/payment-step.test.ts'], 'int', ['test/payments/payments.simulate.int.test.ts']),
    ('m2-payment-outside-tx', [
        (SVC, "const paid = await tx.payment.updateMany(", "const paid = await this.prisma.payment.updateMany("),
    ], None, [], 'int', ['test/orders/orders.transitions.int.test.ts']),
    ('m3a-cash-collected-dropped', [
        (STEPF, "  if (to === 'DELIVERED' && method === 'CASH_ON_DELIVERY') return 'CASH_COLLECTED';\n", ""),
    ], 'unit', ['src/modules/orders/payment-step.test.ts'], 'int', ['test/orders/orders.transitions.int.test.ts', 'test/payments/payments.consistency.int.test.ts']),
    ('m3b-refund-skipped', [
        (STEPF, "  const next = event === null ? step.status : nextPaymentStatus(step.status, event);",
                "  const skip = event === 'ORDER_CANCELLED' && step.status === 'SUCCEEDED';\n  const next = event === null || skip ? step.status : nextPaymentStatus(step.status, event);"),
        (STEPF, "  if (to === 'CANCELLED' && PAID_STAGES.includes(from)) return next === 'REFUNDED';\n", ""),
        (STEPF, "function keepsCardRule({ method, from, to }: PaymentStep", "function keepsCardRule({ method, to }: PaymentStep"),
    ], 'unit', ['src/modules/orders/payment-step.test.ts'], 'int', ['test/payments/payments.consistency.int.test.ts']),
    ('m4-consistency-check-removed', [
        (STEPF, "if (next === null || !keepsCardRule(step, next))", "if (next === null)"),
    ], 'unit', ['src/modules/orders/payment-step.test.ts'], 'int', ['test/payments/payments.consistency.int.test.ts']),
    ('m6a-state-before-ownership', [
        (PAY, "    const payment = await this.prisma.payment.findFirst({\n      where: { orderId, order: { userId: actor.userId } },",
              "    const any = await this.prisma.payment.findFirst({ where: { orderId } });\n    if (any && (any.method !== 'SIMULATED_CARD' || any.status !== 'PENDING'))\n      throw new AppError('ORDER_INVALID_TRANSITION', 'Not pending.');\n    const payment = await this.prisma.payment.findFirst({\n      where: { orderId, order: { userId: actor.userId } },"),
    ], None, [], 'int', ['test/authz/authz-matrix.int.test.ts']),
    ('m6b-simulate-as-owner', [
        (PAY, "      actor: 'system',\n      actorId: null,\n      where: { userId: actor.userId },", "      actor: 'owner',\n      actorId: null,\n      where: { userId: actor.userId },"),
    ], None, [], 'int', ['test/payments/payments.simulate.int.test.ts']),
    ('m7a-cutoff-lte', [
        (EXP, "createdAt: { lt: cutoff }", "createdAt: { lte: cutoff }"),
    ], None, [], 'int', ['test/payments/payments.expiry.int.test.ts']),
    ('m7b-cutoff-16-minutes', [
        (EXP, "PAYMENT_EXPIRY_MS = 15 * 60_000", "PAYMENT_EXPIRY_MS = 16 * 60_000"),
    ], None, [], 'int', ['test/payments/payments.expiry.int.test.ts']),
    ('m7c-stops-at-first-failure', [
        (EXP, "        this.logger.warn(`payment_expiry_skipped orderId=${orderId} code=${codeOf(error)}`);",
              "        this.logger.warn(`payment_expiry_skipped orderId=${orderId} code=${codeOf(error)}`);\n        break;"),
    ], None, [], 'int', ['test/payments/payments.expiry.int.test.ts']),
    ('m8-timer-runs-at-bootstrap', [
        (SCH, "  onApplicationBootstrap(): void {\n", "  onApplicationBootstrap(): void {\n    this.tick();\n"),
    ], 'unit', ['src/modules/payments/payment-expiry.scheduler.test.ts'], None, []),
    ('m9-matrix-rows-removed', [
        (MATRIX, "  ...PAYMENT_ROWS,\n", ""),
    ], None, [], 'int', ['test/authz/authz-matrix.int.test.ts']),
]


def run(name, project, files):
    log = LOG / f'{name}-{project}.txt'
    cmd = [STEP, str(log), 'npx', 'vitest', 'run', '--project', project, *files]
    return subprocess.run(cmd, cwd=REPO / 'apps/api').returncode


summary = []
for name, edits, unit_project, unit_files, int_project, int_files in MUTANTS:
    if ONLY and name not in ONLY:
        continue
    touched = sorted({path for path, _, _ in edits})
    try:
        for path, old, new in edits:
            file = REPO / path
            text = file.read_text()
            if text.count(old) != 1:
                raise SystemExit(f'{name}: pattern not found once in {path}: {old!r}')
            file.write_text(text.replace(old, new))
        subprocess.run(['git', 'diff', '--', *touched], cwd=REPO, stdout=open(LOG / f'{name}.diff', 'w'))
        results = []
        if unit_project:
            results.append(('unit', run(name, unit_project, unit_files)))
        if int_project:
            results.append(('int', run(name, int_project, int_files)))
    finally:
        subprocess.run(['git', 'checkout', '--', *touched], cwd=REPO, check=True)
    line = f'{name}: ' + ', '.join(f'{p} exit={code}' for p, code in results)
    summary.append(line)
    print(line, flush=True)

(LOG / 'summary.txt').write_text('\n'.join(summary) + '\n')
