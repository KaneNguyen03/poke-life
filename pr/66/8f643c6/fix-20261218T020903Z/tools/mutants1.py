import json
import subprocess
import sys

ROOT = '<worktree>'
WEB = f'{ROOT}/apps/web'
S = 'src/features'
MUTANTS = [
    ('M1 sign-in form beside the demo solid', f'{S}/auth/AuthForm.tsx',
     "buttonClass(besideDemo ? 'quiet' : 'primary')", "buttonClass('primary')",
     [f'{S}/checkout/CheckoutPage.test.tsx', f'{S}/orders/OrdersPage.test.tsx']),
    ('M2 standalone sign-in quiet', f'{S}/auth/AuthForm.tsx',
     "buttonClass(besideDemo ? 'quiet' : 'primary')", "buttonClass('quiet')",
     [f'{S}/auth/SignInPage.test.tsx']),
    ('M3 Place order quiet', f'{S}/checkout/CheckoutPage.tsx',
     "className={`${buttonClass()} w-full sm:w-auto sm:self-start`}",
     "className={`${buttonClass('quiet')} w-full sm:w-auto sm:self-start`}",
     [f'{S}/checkout/CheckoutPage.test.tsx']),
    ('M4 CART_STALE panel gains a solid Place order beside Confirm', f'{S}/checkout/CheckoutPage.tsx',
     "            {t('checkout.confirm')}\n          </button>",
     "            {t('checkout.confirm')}\n          </button>\n          <button type=\"submit\" className={buttonClass()}>{t('checkout.place')}</button>",
     [f'{S}/checkout/CheckoutPage.test.tsx']),
    ('M5 empty checkout Build a bowl quiet', f'{S}/checkout/CheckoutPage.tsx',
     "<Link className={`${buttonClass()} ${iconClass('arrow', 'after')}`} to=\"/build\">",
     "<Link className={`${buttonClass('quiet')} ${iconClass('arrow', 'after')}`} to=\"/build\">",
     [f'{S}/checkout/CheckoutPage.test.tsx']),
    ('M6 Decline solid', f'{S}/checkout/PayPage.tsx',
     "className={`${buttonClass('quiet')} grow sm:grow-0`}",
     "className={`${buttonClass()} grow sm:grow-0`}",
     [f'{S}/checkout/PayPage.test.tsx']),
    ('M7 See your order quiet', f'{S}/checkout/PayPage.tsx',
     "<Link className={buttonClass()} to={`/order-placed/${order.id}`}>",
     "<Link className={buttonClass('quiet')} to={`/order-placed/${order.id}`}>",
     [f'{S}/checkout/PayPage.test.tsx']),
    ('M8 See this order solid', f'{S}/orders/OrderPlacedPage.tsx',
     "className={`${buttonClass('quiet')} ${iconClass('arrow', 'after')}`}\n      to={`/orders/${order.id}`}",
     "className={`${buttonClass()} ${iconClass('arrow', 'after')}`}\n      to={`/orders/${order.id}`}",
     [f'{S}/orders/OrderPlacedPage.test.tsx']),
    ('M9 order-placed demo panel dropped', f'{S}/orders/OrderPlacedPage.tsx',
     "      <DemoEntry session={session} />\n", "",
     [f'{S}/orders/OrderPlacedPage.test.tsx']),
    ('M10 orders Pay now solid', f'{S}/orders/OrdersPage.tsx',
     "className={`${buttonClass('quiet')} ml-auto`}", "className={`${buttonClass()} ml-auto`}",
     [f'{S}/orders/OrdersPage.test.tsx']),
    ('M11 See the menu quiet', f'{S}/orders/OrdersPage.tsx',
     "<Link className={`${buttonClass()} ${iconClass('arrow', 'after')}`} to=\"/\">",
     "<Link className={`${buttonClass('quiet')} ${iconClass('arrow', 'after')}`} to=\"/\">",
     [f'{S}/orders/OrdersPage.test.tsx']),
    ('M12 Yes, cancel it solid', f'{S}/orders/OrderPage.tsx',
     "data-action=\"confirm-cancel\"\n            className={buttonClass('danger-quiet')}",
     "data-action=\"confirm-cancel\"\n            className={buttonClass()}",
     [f'{S}/orders/OrderPage.test.tsx']),
    ('M13 order detail Pay now quiet', f'{S}/orders/OrderPage.tsx',
     "<Link className={buttonClass()} to={`/pay/${order.id}`}>",
     "<Link className={buttonClass('quiet')} to={`/pay/${order.id}`}>",
     [f'{S}/orders/OrderPage.test.tsx']),
    ('M14 Cancel order quiet, not danger-quiet', f'{S}/orders/OrderPage.tsx',
     "className={`${buttonClass('danger-quiet')} w-full before:size-4 md:w-auto`}",
     "className={`${buttonClass('quiet')} w-full before:size-4 md:w-auto`}",
     [f'{S}/orders/OrderPage.test.tsx']),
    ('M15 status badge without its own look', f'{S}/orders/OrderPage.tsx',
     "statusBadgeClass(order.status)} min-h-8.5", "statusBadgeClass('PLACED')} min-h-8.5",
     [f'{S}/orders/OrderPage.test.tsx']),
    ('M16 arrived event keeps the check marker', 'src/shared/ui/StatusTimeline.tsx',
     "cancelled ? 'x' : arrived ? 'ring' : 'check'", "cancelled ? 'x' : 'check'",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M17 the mark stays on the first arrival', 'src/shared/ui/StatusTimeline.tsx',
     "oldestFirst(after).findLast(", "oldestFirst(after).find(",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M18 highlight fades under reduced motion too', 'src/shared/ui/StatusTimeline.tsx',
     "'motion-safe:bg-transparent motion-safe:transition-colors",
     "'bg-transparent motion-safe:transition-colors",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M20 the mark goes when an update brings no new event', 'src/shared/ui/StatusTimeline.tsx',
     "arrived: arrivedEvent(state.seen, events) ?? state.arrived", "arrived: arrivedEvent(state.seen, events)",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M19 Cancelled marker on brand', 'src/shared/ui/StatusTimeline.tsx',
     "${cancelled ? 'bg-danger' : 'bg-brand'}", "bg-brand",
     ['src/shared/ui/StatusTimeline.test.tsx']),
]

only = set(sys.argv[1:])
results = []
for name, path, old, new, tests in MUTANTS:
    if only and name.split()[0] not in only:
        continue
    file = f'{WEB}/{path}'
    source = open(file).read()
    if source.count(old) != 1:
        results.append({'mutant': name, 'error': f'pattern found {source.count(old)} times'})
        continue
    open(file, 'w').write(source.replace(old, new))
    try:
        run = subprocess.run(['npx', 'vitest', 'run', *tests], cwd=WEB, capture_output=True, text=True)
        out = run.stdout + run.stderr
        failed = sorted({line.strip() for line in out.splitlines() if line.strip().startswith(('×', 'FAIL'))})
        results.append({'mutant': name, 'file': path, 'exit': run.returncode, 'failed': failed[:6]})
        with open(f'<scratch>/out/mutants-round1/{name.split()[0]}.log', 'w') as log:
            log.write(f'{name}\n--- {path}\n- {old}\n+ {new}\n\n{out}')
    finally:
        open(file, 'w').write(source)
print(json.dumps(results, indent=1, ensure_ascii=False))
