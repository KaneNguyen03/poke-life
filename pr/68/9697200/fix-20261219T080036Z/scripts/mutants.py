import json
import subprocess
import sys
import time

ROOT = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:] if len(sys.argv) > 3 else None
W = 'apps/web/src/'
B = W + 'features/admin/orders/OrdersBoard.tsx'
BT = 'src/features/admin/orders/OrdersBoard.test.tsx'
OP = W + 'features/orders/OrderPage.tsx'
OPT = ['src/features/orders/OrderPage.test.tsx', 'src/features/orders/SignInFirst.test.tsx']

MUTANTS = [
    ('M1', 'a third button on a Placed card', B,
     "  const moves = adminMoves(order.status);\n",
     "  const moves = [...adminMoves(order.status), ...(order.status === 'PLACED' ? [{ to: 'DELIVERED' as const, label: 'admin.orders.markDelivered' as const, needsReason: false }] : [])];\n",
     [BT]),
    ('M2', 'a button on a Delivered card', B,
     "  const moves = adminMoves(order.status);\n",
     "  const moves = order.status === 'DELIVERED' ? [{ to: 'CANCELLED' as const, label: 'admin.orders.cancel' as const, needsReason: false }] : adminMoves(order.status);\n",
     [BT]),
    ('M3', 'a cancel from Out for delivery sent without its reason (dialog drops it)', B,
     "            void run(reasoned.to, reason);",
     "            void run(reasoned.to);",
     [BT]),
    ('M4', 'the move request drops the reason', B,
     "transitionBodySchema.parse({ to, reason })",
     "transitionBodySchema.parse({ to })",
     [BT]),
    ('M5', 'a move sent twice on a double click (buttons not disabled while busy)', B,
     "              disabled={busy}\n",
     "",
     [BT]),
    ('M6', 'an arrival dropped (order.updated ignored)', B,
     "      onEvent: fetchAgain,",
     "      onEvent: () => undefined,",
     [BT]),
    ('M7', 'no catch-up on reconnect (onConnect ignored)', B,
     "      onConnect: fetchAgain,",
     "      onConnect: () => undefined,",
     [BT]),
    ('M8', "a failed move's error swallowed", B,
     "      setFailure(errorMessageKey(error));",
     "      void error;",
     [BT]),
    ('M9', 'the live region filled on first load', OP,
     "order.status === loadedStatus ? '' :",
     "false ? '' :",
     OPT),
    ('M10', 'the live region never updated', OP,
     "order.status === loadedStatus ? '' :",
     "true ? '' :",
     OPT),
    ('M11', 'the live region gets a second status role', OP,
     '<p aria-live="polite" className="sr-only">',
     '<p aria-live="polite" role="status" className="sr-only">',
     OPT),
    ('M12', 'no h1 on /pay while loading', W + 'features/checkout/PayPage.tsx',
     "  if (!order.data) return <OrderPending error={order.error} />;",
     "  if (!order.data) return order.error ? <OrderPending error={order.error} /> : <p role=\"status\">{'Loading your order…'}</p>;",
     ['src/features/checkout/PayPage.test.tsx']),
    ('M13', 'the wrap option returning nowrap', W + 'shared/ui/classes.ts',
     "${wrap ? 'whitespace-normal' : 'whitespace-nowrap'}",
     "${wrap ? 'whitespace-nowrap' : 'whitespace-nowrap'}",
     ['src/shared/ui/classes.test.ts', BT, 'src/features/orders/OrdersPage.test.tsx', 'src/features/orders/OrderPage.test.tsx']),
    ('M14', 'a navigation entry pointing elsewhere', W + 'features/admin/layout/AdminLayout.tsx',
     '<NavLink to="/admin/orders"',
     '<NavLink to="/admin/stats"',
     ['src/features/admin/layout/AdminLayout.test.tsx']),
    ('M15', 'the columns in another order', B,
     "  'PLACED',\n  'PREPARING',\n",
     "  'PREPARING',\n  'PLACED',\n",
     [BT]),
    ('M16', "the board's cache shared between admins (viewer dropped from the key)", B,
     "queryKey: ['admin-orders', viewer],",
     "queryKey: ['admin-orders'],",
     [BT]),
    ('M17', "the card's Cancel drawn quiet, not danger-quiet", B,
     "buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'quiet')",
     "buttonClass('quiet')",
     [BT]),
    ('M18', 'the nav loses its label', W + 'features/admin/layout/AdminLayout.tsx',
     "<nav aria-label={t('admin.title')}",
     "<nav",
     ['src/features/admin/layout/AdminLayout.test.tsx']),
    ('M19', 'the dialog loses its name', B,
     "      aria-labelledby={titleId}\n      className={DIALOG}",
     "      className={DIALOG}",
     [BT]),
    ('M20', 'the board refetch after a move dropped', B,
     "    } finally {\n      await queryClient.invalidateQueries({ queryKey: query.queryKey });\n    }",
     "    } finally {\n      void 0;\n    }",
     [BT]),
]


def run(cmd, cwd):
    started = time.time()
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr, round(time.time() - started, 1)


results = []
for mid, name, path, old, new, tests in MUTANTS:
    if ONLY and mid not in ONLY:
        continue
    full = f'{ROOT}/{path}'
    src = open(full, encoding='utf8').read()
    count = src.count(old)
    if count != 1:
        results.append({'id': mid, 'name': name, 'file': path, 'error': f'pattern found {count} times'})
        print(mid, 'PATTERN', count, flush=True)
        continue
    open(full, 'w', encoding='utf8').write(src.replace(old, new))
    try:
        code, out, secs = run(['../../node_modules/.bin/vitest', 'run', *tests], f'{ROOT}/apps/web')
    finally:
        subprocess.run(['git', 'checkout', '--', path], cwd=ROOT, check=True)
    failed = [l.strip() for l in out.splitlines() if l.strip().startswith(('×', 'FAIL', '✗'))][:4]
    summary = [l.strip() for l in out.splitlines() if 'Tests ' in l][-1:]
    verdict = 'killed' if code != 0 else 'survived'
    results.append({'id': mid, 'name': name, 'file': path, 'tests': tests, 'exit': code,
                    'verdict': verdict, 'first_red': failed, 'summary': summary, 'seconds': secs})
    print(mid, verdict, code, summary, failed[:2], flush=True)
    with open(f'{OUT}/mutant-{mid}.txt', 'w', encoding='utf8') as f:
        f.write(f'{mid} {name}\nfile {path}\n--- old\n{old}\n--- new\n{new}\ncommand: vitest run {" ".join(tests)} (in apps/web)\nexit {code}\n\n{out}')

json.dump(results, open(f'{OUT}/mutants{"-" + "-".join(ONLY) if ONLY else ""}.json', 'w'), indent=1, ensure_ascii=False)
dirty = subprocess.run(['git', 'status', '--short'], cwd=ROOT, capture_output=True, text=True).stdout
print('clean tree after mutants:', dirty == '', flush=True)
