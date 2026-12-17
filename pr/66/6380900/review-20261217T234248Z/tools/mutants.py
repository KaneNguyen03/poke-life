import json, os, re, subprocess, sys, time

CLONE = '<clone>'
LOGS = '<scratch>/logs/mutants'
OUT = '<review-dir>/mutants'
os.makedirs(LOGS, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

W = 'apps/web/src/'
MUTANTS = [
    ('M1', 'highlight shown on first load', W + 'shared/ui/StatusTimeline.tsx',
     "useState<ArrivedState>({ seen: events, arrived: null })", "useState<ArrivedState>({ seen: [], arrived: null })"),
    ('M2', 'highlight never switched on (no bg-highlight on the arrived row)', W + 'shared/ui/StatusTimeline.tsx',
     "${arrived ? `bg-highlight ${fading ? ARRIVED_FADE : ''}` : ''}", "${arrived ? `${fading ? ARRIVED_FADE : ''}` : ''}"),
    ('M3', 'fade never switched on (the two-frame effect never sets fading)', W + 'shared/ui/StatusTimeline.tsx',
     "        setFading(true);\n", "        setFading(false);\n"),
    ('M4', 'highlight dropped under reduced motion (bg-highlight only with motion)', W + 'shared/ui/StatusTimeline.tsx',
     "${arrived ? `bg-highlight ", "${arrived ? `motion-safe:bg-highlight "),
    ('M5', 'fade with no hold (delay token removed from ARRIVED_FADE)', W + 'shared/ui/StatusTimeline.tsx',
     " motion-safe:delay-(--duration-highlight-hold)", ""),
    ('M6', '"Cancel order" still shown after Preparing', W + 'features/orders/OrderPage.tsx',
     "const shown = ownerCanCancel(status) && !state.refused;", "const shown = (ownerCanCancel(status) || status === 'PREPARING') && !state.refused;"),
    ('M7', '"Try again" missing after a decline', W + 'features/checkout/PayPage.tsx',
     "{state === 'declined' || state === 'expired'", "{state === 'expired'"),
    ('M8', 'order page total shown without the delivery fee', W + 'features/orders/OrderPage.tsx',
     "{formatVnd(order.totalVnd, locale)}", "{formatVnd(order.subtotalVnd, locale)}"),
    ('M9', 'checkout summary total without the delivery fee', W + 'features/checkout/CheckoutPage.tsx',
     "{formatVnd(totals.totalVnd, locale)}", "{formatVnd(totals.subtotalVnd, locale)}"),
    ('M10', 'default payment choice flipped to card', W + 'features/checkout/CheckoutPage.tsx',
     'initial="CASH_ON_DELIVERY"', 'initial="SIMULATED_CARD"'),
    ('M11', 'test id cart-stale renamed', W + 'features/checkout/CheckoutPage.tsx',
     'data-testid="cart-stale"', 'data-testid="cart-stale-panel"'),
    ('M12', 'label "Place order" renamed (en)', W + 'shared/i18n/locales/en.json',
     '"checkout.place": "Place order"', '"checkout.place": "Place the order"'),
    ('M13', 'data-action confirm-cancel renamed', W + 'features/orders/OrderPage.tsx',
     'data-action="confirm-cancel"', 'data-action="confirm"'),
    ('M14', 'a second h1: the sign-in form beside the demo keeps its h1', W + 'features/auth/AuthForm.tsx',
     "const Heading = besideDemo ? 'h2' : 'h1';", "const Heading = 'h1';"),
    ('M15', 'signed-out /orders/:id loses its h1', W + 'features/orders/OrderPage.tsx',
     "        <h1>{t('orders.title')}</h1>\n        <SignInFirst session={session} intro=\"orders.signInIntro\" />",
     "        <SignInFirst session={session} intro=\"orders.signInIntro\" />"),
    ('M16', 'min-h-svh taken off "Loading your orders…"', W + 'features/orders/OrdersPage.tsx',
     '<p role="status" className="min-h-svh text-muted">', '<p role="status" className="text-muted">'),
    ('M17', 'min-h-svh taken off "Loading your order…"', W + 'features/orders/OrderPlacedPage.tsx',
     '<p role="status" className="min-h-svh text-muted">', '<p role="status" className="text-muted">'),
    ('M18', "the badge's wrap taken away (orders list and order page)", W + 'features/orders/OrdersPage.tsx',
     ' mt-2 whitespace-normal!', ' mt-2'),
    ('M19', "the order page badge's wrap taken away", W + 'features/orders/OrderPage.tsx',
     ' min-h-8.5 whitespace-normal! before:size-4', ' min-h-8.5 before:size-4'),
    ('M20', "the session line's size removed (signed out)", W + 'features/auth/SessionCheck.tsx',
     '<p className="text-sm text-muted">{t(\'session.signedOut\')}</p>', '<p className="text-muted">{t(\'session.signedOut\')}</p>'),
    ('M21', 'payment radio loses aria-labelledby (name becomes label + note)', W + 'features/checkout/fields.tsx',
     "              aria-labelledby={`${id}-${option.value}`}\n", ""),
    ('M22', 'fade transitions text colour too -> only background (F1 fix shape, must stay green)', W + 'shared/ui/StatusTimeline.tsx',
     'motion-safe:transition-colors', 'motion-safe:transition-[background-color]'),
    ('M23', '"See this order" dropped from the cancelled order-placed state', W + 'features/orders/OrderPlacedPage.tsx',
     "          <h1>{t('orderPlaced.cancelled')}</h1>\n          {toOrder}", "          <h1>{t('orderPlaced.cancelled')}</h1>"),
    ('M24', 'DemoEntry panel loses empty:hidden', W + 'features/orders/SignInFirst.tsx',
     ' p-5 empty:hidden lg:p-7', ' p-5 lg:p-7'),
    ('M25', 'stale panel moved off highlight back to danger-soft', W + 'features/checkout/CheckoutPage.tsx',
     'rounded-md bg-highlight p-4', 'rounded-md bg-danger-soft p-4'),
]


MUTANTS2 = [
    ('M26', 'highlight hold token set to 0 ms in theme.css', 'apps/web/src/app/theme.css',
     '--duration-highlight-hold: 1000ms;', '--duration-highlight-hold: 0ms;'),
    ('M27', 'the rewritten Choice checks the other method by default', W + 'features/checkout/fields.tsx',
     'defaultChecked={option.value === initial}', 'defaultChecked={option.value !== initial}'),
    ('M28', 'orders "Pay now" solid (a second solid with orders)', W + 'features/orders/OrdersPage.tsx',
     "<Link className={`${buttonClass('quiet')} ml-auto`} to={`/pay/${order.id}`}>", "<Link className={`${buttonClass()} ml-auto`} to={`/pay/${order.id}`}>"),
    ('M29', 'order-placed "See this order" solid (second solid while awaiting payment)', W + 'features/orders/OrderPlacedPage.tsx',
     "className={`${buttonClass('quiet')} ${iconClass('arrow', 'after')}`}", "className={`${buttonClass()} ${iconClass('arrow', 'after')}`}"),
    ('M30', 'pay "Pay" quiet (the one main action taken away)', W + 'features/checkout/PayPage.tsx',
     "className={`${buttonClass()} ${iconClass('card')} grow sm:grow-0`}", "className={`${buttonClass('quiet')} ${iconClass('card')} grow sm:grow-0`}"),
    ('M31', 'order summary shadow as the bare utility', W + 'features/checkout/CheckoutPage.tsx',
     'shadow-(--shadow-lg)', 'shadow-lg'),
    ('M32', 'pay card measure as max-w-prose', W + 'features/checkout/PayPage.tsx',
     'max-w-(--container-prose)', 'max-w-prose'),
    ('M33', 'fade outside motion-safe (bare transition-colors)', W + 'shared/ui/StatusTimeline.tsx',
     'motion-safe:transition-colors', 'transition-colors'),
    ('M34', 'order page details panel back to one column at 640 (no sm:grid-cols-2)', W + 'features/orders/OrderPage.tsx',
     'grid gap-x-6 gap-y-4 px-5 py-5.5 sm:grid-cols-2', 'grid gap-x-6 gap-y-4 px-5 py-5.5'),
    ('M35', 'arrived row keeps the check marker (no ring)', W + 'shared/ui/StatusTimeline.tsx',
     "const marker = cancelled ? 'x' : arrived ? 'ring' : 'check';", "const marker = cancelled ? 'x' : 'check';"),
]

only = set(sys.argv[1:])
if only & {m[0] for m in MUTANTS2}:
    MUTANTS = MUTANTS + MUTANTS2
results = []
for mid, what, path, old, new in MUTANTS:
    if only and mid not in only:
        continue
    full = os.path.join(CLONE, path)
    src = open(full, encoding='utf8').read()
    n = src.count(old)
    if n != 1:
        results.append({'id': mid, 'what': what, 'file': path, 'error': f'pattern found {n} times'})
        print(mid, 'PATTERN', n, flush=True)
        continue
    open(full, 'w', encoding='utf8').write(src.replace(old, new))
    t0 = time.time()
    p = subprocess.run(['npx', 'vitest', 'run', '--reporter=default'], cwd=os.path.join(CLONE, 'apps/web'), capture_output=True, text=True, env={**os.environ, 'CI': '1', 'FORCE_COLOR': '0', 'NO_COLOR': '1'})
    log = p.stdout + p.stderr
    open(os.path.join(LOGS, f'{mid}.log'), 'w').write(log)
    failed = sorted(set(re.findall(r'^\s*(?:×|✗|FAIL)\s+(.+?)(?:\s+\d+ms)?$', log, re.M)))
    summary = re.findall(r'^\s+Tests\s+(\d.+)$', log, re.M)
    subprocess.run(['git', 'checkout', 'HEAD', '--', path], cwd=CLONE, check=True)
    st = subprocess.run(['git', 'status', '--porcelain', '--', 'apps/web/src'], cwd=CLONE, capture_output=True, text=True).stdout.strip()
    r = {'id': mid, 'what': what, 'file': path, 'exit': p.returncode, 'killed': p.returncode != 0, 'tests': summary[-1] if summary else None, 'failing': failed[:8], 'secs': round(time.time() - t0), 'restored_clean': st == ''}
    results.append(r)
    print(mid, 'KILLED' if r['killed'] else 'SURVIVED', r['tests'], r['failing'][:3], flush=True)
    json.dump(results, open(os.path.join(OUT, 'summary-partial.json'), 'w'), indent=1, ensure_ascii=False)

json.dump(results, open(os.path.join(OUT, f"summary{'-' + '-'.join(sorted(only)) if only else ''}.json"), 'w'), indent=1, ensure_ascii=False)
