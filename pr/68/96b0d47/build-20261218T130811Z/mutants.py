import json
import subprocess
import sys

ROOT = sys.argv[1]
OUT = sys.argv[2]
W = 'apps/web/src/'
B = W + 'features/admin/orders/OrdersBoard.tsx'

MUTANTS = [
    ('wrap option ignored', W + 'shared/ui/classes.ts',
     "${wrap ? 'whitespace-normal' : 'whitespace-nowrap'}", "whitespace-nowrap",
     ['src/shared/ui/classes.test.ts']),
    ('nowrap dropped without the option', W + 'shared/ui/classes.ts',
     "${wrap ? 'whitespace-normal' : 'whitespace-nowrap'}", "whitespace-normal",
     ['src/shared/ui/classes.test.ts']),
    ('/orders badge back to whitespace-normal!', W + 'features/orders/OrdersPage.tsx',
     "statusBadgeClass(order.status, { wrap: true })} mt-2", "statusBadgeClass(order.status)} mt-2 whitespace-normal!",
     ['src/features/orders/OrdersPage.test.tsx']),
    ('/orders/:id badge back to whitespace-normal!', W + 'features/orders/OrderPage.tsx',
     "statusBadgeClass(order.status, { wrap: true })} min-h-8.5", "statusBadgeClass(order.status)} min-h-8.5 whitespace-normal!",
     ['src/features/orders/OrderPage.test.tsx']),
    ('live region filled on first load', W + 'features/orders/OrderPage.tsx',
     "order.status === loadedStatus ? '' :", "false ? '' :",
     ['src/features/orders/OrderPage.test.tsx']),
    ('live region never filled', W + 'features/orders/OrderPage.tsx',
     "order.status === loadedStatus ? '' :", "true ? '' :",
     ['src/features/orders/OrderPage.test.tsx']),
    ('OrderPending without its h1', W + 'features/orders/OrderPlacedPage.tsx',
     "      <h1>{t('order.heading')}</h1>\n", "",
     ['src/features/orders/OrderPage.test.tsx', 'src/features/orders/OrderPlacedPage.test.tsx', 'src/features/checkout/PayPage.test.tsx']),
    ('session check without its h1', W + 'features/orders/OrderPage.tsx',
     "        <h1>{t('order.heading')}</h1>\n", "",
     ['src/features/orders/SignInFirst.test.tsx']),
    ('admin nav without the board', W + 'features/admin/layout/AdminLayout.tsx',
     'to="/admin/orders"', 'to="/admin/order"',
     ['src/features/admin/layout/AdminLayout.test.tsx']),
    ('admin nav home not end-matched', W + 'features/admin/layout/AdminLayout.tsx',
     '<NavLink end to="/admin"', '<NavLink to="/admin/"',
     ['src/features/admin/layout/AdminLayout.test.tsx']),
    ('admin email cannot break', W + 'features/admin/layout/AdminLayout.tsx',
     'className="min-w-0 text-sm wrap-break-word text-muted"', 'className="text-sm text-muted"',
     ['src/features/admin/layout/AdminLayout.test.tsx']),
    ('moves not limited to admin', B,
     "from === status && actors.includes('admin') && label", "from === status && label",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('moves not limited to the status', B,
     "from === status && actors.includes('admin') && label", "actors.includes('admin') && label",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('cancel from out for delivery sent without a reason', B,
     "needsReason: reasonRequired }", "needsReason: false }",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('blank reason accepted', B,
     "formText(form, 'reason').trim() || null", "formText(form, 'reason') || null",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('reason field not required', B,
     "          required\n          maxLength={500}", "          maxLength={500}",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('advance button solid brand', B,
     "buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'quiet')", "buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'primary')",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('dialog confirm solid brand', B,
     '<button type="submit" className={buttonClass(\'danger-quiet\')}>', '<button type="submit" className={buttonClass()}>',
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('board badge without the wrap option', B,
     "statusBadgeClass(order.status, { wrap: true })", "statusBadgeClass(order.status)",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
    ('one column dropped from the query', B,
     "  'DELIVERED',\n  'CANCELLED',\n] as const", "  'CANCELLED',\n] as const",
     ['src/features/admin/orders/OrdersBoard.test.tsx']),
]

rows = []
for name, rel, old, new, tests in MUTANTS:
    path = f'{ROOT}/{rel}'
    original = open(path, encoding='utf-8').read()
    if original.count(old) != 1:
        rows.append({'mutant': name, 'result': f'NOT APPLIED ({original.count(old)} matches)'})
        continue
    open(path, 'w', encoding='utf-8').write(original.replace(old, new))
    try:
        run = subprocess.run(['npx', 'vitest', 'run', '--root', 'apps/web', *tests],
                             cwd=ROOT, capture_output=True, text=True, timeout=600)
        failed = [line.strip() for line in run.stdout.splitlines() if line.strip().startswith('×')]
        rows.append({'mutant': name, 'file': rel, 'exit': run.returncode, 'failed': failed[:4]})
    finally:
        open(path, 'w', encoding='utf-8').write(original)
    print(json.dumps(rows[-1], ensure_ascii=False), flush=True)

json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('survivors:', [r['mutant'] for r in rows if r.get('exit') == 0 or 'result' in r])
