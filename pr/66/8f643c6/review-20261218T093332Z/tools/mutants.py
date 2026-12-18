import json, os, re, subprocess, sys, time

CLONE = '<clone>'
LOGS = '<scratch>/logs/mutants'
OUT = '<review-dir>/mutants'
os.makedirs(LOGS, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

W = 'apps/web/src/'
LAYER0 = 'motion-safe:supports-[transition-behavior:allow-discrete]:before:opacity-0 '
MUTANTS = [
    ('M1', 'hook starts from [] (newest event highlighted on first load)', W + 'shared/ui/StatusTimeline.tsx',
     "useState<ArrivedState>({ seen: events, arrived: null })", "useState<ArrivedState>({ seen: [], arrived: null })"),
    ('M2', 'no highlight colour on the layer', W + 'shared/ui/StatusTimeline.tsx',
     "before:rounded-md before:bg-highlight ", "before:rounded-md "),
    ('M3', 'the layer never fades (opacity-0 removed)', W + 'shared/ui/StatusTimeline.tsx',
     LAYER0, ""),
    ('M3b', 'no starting style (layer starts transparent: no highlight seen)', W + 'shared/ui/StatusTimeline.tsx',
     " motion-safe:supports-[transition-behavior:allow-discrete]:starting:before:opacity-100", ""),
    ('M4', 'layer transparent under reduced motion too (opacity-0 without motion-safe)', W + 'shared/ui/StatusTimeline.tsx',
     LAYER0, "supports-[transition-behavior:allow-discrete]:before:opacity-0 "),
    ('M5', 'no hold (delay removed)', W + 'shared/ui/StatusTimeline.tsx',
     " motion-safe:supports-[transition-behavior:allow-discrete]:before:delay-(--duration-highlight-hold)", ""),
    ('M5b', 'fade duration removed', W + 'shared/ui/StatusTimeline.tsx',
     " motion-safe:supports-[transition-behavior:allow-discrete]:before:duration-(--duration-highlight)", ""),
    ('S1m', "the row's own colours transition again", W + 'shared/ui/StatusTimeline.tsx',
     "className={`relative isolate -mx-3", "className={`motion-safe:transition-colors relative isolate -mx-3"),
    ('S2m', 'a row the mark left keeps the layer (Preparing)', W + 'shared/ui/StatusTimeline.tsx',
     "${arrived ? ARRIVED_LAYER : ''}", "${arrived || event.to === 'PREPARING' ? ARRIVED_LAYER : ''}"),
    ('S2n', 'layer drawn above the text (isolate removed)', W + 'shared/ui/StatusTimeline.tsx',
     "relative isolate -mx-3", "relative -mx-3"),
    ('M7', 'one update with two events marks the oldest new one', W + 'shared/ui/StatusTimeline.tsx',
     "oldestFirst(after).findLast(", "oldestFirst(after).find("),
    ('M35', 'arrived row keeps the check marker', W + 'shared/ui/StatusTimeline.tsx',
     "const marker = cancelled ? 'x' : arrived ? 'ring' : 'check';", "const marker = cancelled ? 'x' : 'check';"),
    ('M10', 'default payment initial="SIMULATED_CARD"', W + 'features/checkout/CheckoutPage.tsx',
     'initial="CASH_ON_DELIVERY"', 'initial="SIMULATED_CARD"'),
    ('M27', 'Choice defaultChecked flipped', W + 'features/checkout/fields.tsx',
     'defaultChecked={option.value === initial}', 'defaultChecked={option.value !== initial}'),
    ('M21', 'radio loses aria-labelledby', W + 'features/checkout/fields.tsx',
     "              aria-labelledby={`${id}-${option.value}`}\n", ""),
    ('M21b', 'radio note no longer its description', W + 'features/checkout/fields.tsx',
     "              aria-describedby={`${id}-${option.value}-note`}\n", ""),
    ('M25', 'CART_STALE panel back on danger-soft', W + 'features/checkout/CheckoutPage.tsx',
     'rounded-md bg-highlight p-4', 'rounded-md bg-danger-soft p-4'),
    ('S3m', "phone error drawn as its hint again", W + 'features/checkout/CheckoutPage.tsx',
     "hint={t('checkout.phoneHint')}\n          error={error('phone')}", "hint={error('phone') || t('checkout.phoneHint')}"),
    ('S3n', 'text area error drawn muted', W + 'features/checkout/fields.tsx',
     "flex items-start gap-1.5 text-sm text-danger`}", "flex items-start gap-1.5 text-sm text-muted`}"),
    ('S3o', 'text area error not linked to its field', W + 'features/checkout/fields.tsx',
     "aria-describedby={error ? `${id}-error` : undefined}", "aria-describedby={undefined}"),
    ('S3p', 'address error dropped', W + 'features/checkout/CheckoutPage.tsx',
     "error={error('address')}", ""),
    ('M14', 'sign-in form beside the demo keeps its h1', W + 'features/auth/AuthForm.tsx',
     "const Heading = besideDemo ? 'h2' : 'h1';", "const Heading = 'h1';"),
    ('M15', 'signed-out /orders/:id loses its h1', W + 'features/orders/OrderPage.tsx',
     "        <h1>{t('orders.title')}</h1>\n        <SignInFirst session={session} intro=\"orders.signInIntro\" />",
     "        <SignInFirst session={session} intro=\"orders.signInIntro\" />"),
    ('M15b', '/orders loses its h1', W + 'features/orders/OrdersPage.tsx',
     "      <h1>{t('orders.title')}</h1>\n", ""),
    ('M20', "session line's size removed (signed out)", W + 'features/auth/SessionCheck.tsx',
     '<p className="text-sm text-muted">{t(\'session.signedOut\')}</p>', '<p className="text-muted">{t(\'session.signedOut\')}</p>'),
    ('M20b', "session line's size removed (signed in)", W + 'features/auth/SessionCheck.tsx',
     '<div className="flex flex-col items-start gap-3 text-sm">', '<div className="flex flex-col items-start gap-3">'),
    ('X1', 'S4 exception removed (no reserve on the order page)', W + 'features/orders/OrderPage.tsx',
     "const LOADING_ORDER = 'max-lg:min-h-svh';", "const LOADING_ORDER = '';"),
    ('X2', 'min-h-svh back on "Loading your orders…"', W + 'features/orders/OrdersPage.tsx',
     '<p role="status" className="text-muted">\n        {t(\'orders.loading\')}', '<p role="status" className="min-h-svh text-muted">\n        {t(\'orders.loading\')}'),
    ('X3', 'reserve kept when the order is not found', W + 'features/orders/OrderPage.tsx',
     "<div className={error ? undefined : LOADING_ORDER}>", "<div className={LOADING_ORDER}>"),
    ('M14b', 'the standalone sign-in form loses its h1 (always h2)', W + 'features/auth/AuthForm.tsx',
     "const Heading = besideDemo ? 'h2' : 'h1';", "const Heading = 'h2';"),
    ('N7m', 'vi card note back to "thử"', W + 'shared/i18n/locales/vi.json',
     '"Thanh toán mô phỏng: không trừ tiền thẻ thật."', '"Thanh toán thử: không trừ tiền thẻ thật."'),
]

only = set(sys.argv[1:])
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
    while float(open('/proc/loadavg').read().split()[0]) > 6.0:
        time.sleep(5)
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
