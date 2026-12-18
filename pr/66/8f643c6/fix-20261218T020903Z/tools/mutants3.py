import json
import subprocess
import sys

ROOT = '<worktree>'
WEB = f'{ROOT}/apps/web'
S = 'src/features'
MUTANTS = [
    ('M1 highlight shown on first load', 'src/shared/ui/StatusTimeline.tsx',
     "useState<ArrivedState>({ seen: events, arrived: null })", "useState<ArrivedState>({ seen: [], arrived: null })",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M2 the arrived row gets no highlight', 'src/shared/ui/StatusTimeline.tsx',
     "${arrived ? ARRIVED_LAYER : ''}", "${arrived ? '' : ''}",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M3 the fade never switches on (layer stays opaque)', 'src/shared/ui/StatusTimeline.tsx',
     " motion-safe:supports-[transition-behavior:allow-discrete]:before:opacity-0 ", " ",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M3b the layer starts transparent (no starting style)', 'src/shared/ui/StatusTimeline.tsx',
     " motion-safe:supports-[transition-behavior:allow-discrete]:starting:before:opacity-100", "",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M4 highlight dropped under reduced motion', 'src/shared/ui/StatusTimeline.tsx',
     "before:rounded-md before:bg-highlight ", "before:rounded-md motion-safe:before:bg-highlight ",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('M5 fade with no hold', 'src/shared/ui/StatusTimeline.tsx',
     " motion-safe:supports-[transition-behavior:allow-discrete]:before:delay-(--duration-highlight-hold)", "",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('S1m the fade put back on the row colours', 'src/shared/ui/StatusTimeline.tsx',
     "className={`relative isolate -mx-3 grid", "className={`relative isolate motion-safe:transition-colors -mx-3 grid",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('S2m a row the mark left keeps the highlight', 'src/shared/ui/StatusTimeline.tsx',
     "${arrived ? ARRIVED_LAYER : ''}", "${arrived || event.to === 'PREPARING' ? ARRIVED_LAYER : ''}",
     ['src/shared/ui/StatusTimeline.test.tsx']),
    ('S3m the phone error drawn as its hint again', 'src/features/checkout/CheckoutPage.tsx',
     "          hint={t('checkout.phoneHint')}\n          error={error('phone')}", "          hint={error('phone') || t('checkout.phoneHint')}",
     ['src/features/checkout/CheckoutPage.test.tsx']),
    ('S3n the note error drawn muted and small', 'src/features/checkout/fields.tsx',
     "flex items-start gap-1.5 text-sm text-danger", "flex items-start gap-1.5 text-xs text-muted",
     ['src/features/checkout/CheckoutPage.test.tsx']),
    ('M10 default payment flipped to card', 'src/features/checkout/CheckoutPage.tsx',
     'initial="CASH_ON_DELIVERY"', 'initial="SIMULATED_CARD"',
     ['src/features/checkout/CheckoutPage.test.tsx']),
    ('M27 Choice checks the other method', 'src/features/checkout/fields.tsx',
     'defaultChecked={option.value === initial}', 'defaultChecked={option.value !== initial}',
     ['src/features/checkout/CheckoutPage.test.tsx']),
    ('M14 sign-in beside the demo keeps its h1', 'src/features/auth/AuthForm.tsx',
     "const Heading = besideDemo ? 'h2' : 'h1';", "const Heading = 'h1';",
     ['src/features/checkout/CheckoutPage.test.tsx', 'src/features/orders/SignInFirst.test.tsx']),
    ('M15 signed-out /orders/:id loses its h1', 'src/features/orders/OrderPage.tsx',
     "        <h1>{t('orders.title')}</h1>\n        <SignInFirst session={session} intro=\"orders.signInIntro\" />", "        <SignInFirst session={session} intro=\"orders.signInIntro\" />",
     ['src/features/orders/SignInFirst.test.tsx']),
    ('M20 the session line size removed', 'src/features/auth/SessionCheck.tsx',
     '<p className="text-sm text-muted">{t(\'session.signedOut\')}</p>', '<p className="text-muted">{t(\'session.signedOut\')}</p>',
     ['src/features/auth/SessionCheck.test.tsx']),
    ('M21 radio loses aria-labelledby', 'src/features/checkout/fields.tsx',
     "              aria-labelledby={`${id}-${option.value}`}\n", "",
     ['src/features/checkout/CheckoutPage.test.tsx']),
    ('M25 stale panel back to danger-soft', 'src/features/checkout/CheckoutPage.tsx',
     'rounded-md bg-highlight p-4', 'rounded-md bg-danger-soft p-4',
     ['src/features/checkout/CheckoutPage.test.tsx']),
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
        with open(f'<scratch>/out/mutants/{name.split()[0]}.log', 'w') as log:
            log.write(f'{name}\n--- {path}\n- {old}\n+ {new}\n\n{out}')
    finally:
        open(file, 'w').write(source)
print(json.dumps(results, indent=1, ensure_ascii=False))
