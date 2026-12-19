import json
import subprocess
import sys

ROOT = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:]
W = 'apps/web/src/'
B = W + 'features/admin/orders/OrdersBoard.tsx'
L = W + 'features/admin/orders/board-live.ts'
BT = 'src/features/admin/orders/OrdersBoard.test.tsx'
LT = 'src/features/admin/orders/board-live.test.ts'

MUTANTS = [
    ('M3', 'the dialog confirm drops the reason', B,
     'void onMove(order, cancel.to, reason);', 'void onMove(order, cancel.to);', [BT]),
    ('M4', 'the move request drops the reason', L,
     'transitionBodySchema.parse({ to, reason })', 'transitionBodySchema.parse({ to })', [LT]),
    ('M5a', 'buttons not disabled while a move is in flight', B,
     '              disabled={moving}\n', '', [BT]),
    ('M5b', 'no guard against a second press while a move is in flight', L,
     '    if (state.moving.includes(order.id)) return;\n', '', [LT]),
    ('M6', 'an arrival dropped (onEvent does nothing)', L,
     'onEvent: () => {\n          void fetchAgain();\n        },', 'onEvent: () => undefined,', [LT]),
    ('M7', 'no catch-up on (re)connect', L,
     'onConnect: () => {\n          void fetchAgain().then(() => {\n            set({ socketDown: false });\n          });\n        },',
     'onConnect: () => {\n          set({ socketDown: false });\n        },', [LT]),
    ('M8a', "a failed move's error swallowed", L,
     'failure = moveFailureKey(error);', 'void error;', [LT]),
    ('M8b', "a failure kept but not shown on the card", B,
     '      {failure ? (', '      {false ? (', [BT]),
    ('M11', 'the live region gains a second status role', W + 'features/orders/OrderPage.tsx',
     '<p aria-live="polite" className="sr-only">', '<p aria-live="polite" role="status" className="sr-only">',
     ['src/features/orders/OrderPage.test.tsx']),
    ('M16', "the board's cache shared between admins", L,
     "queryKey: ['admin-orders', viewer],", "queryKey: ['admin-orders'],", [LT]),
    ('M17', "the card's Cancel drawn quiet", B,
     "buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'quiet')", "buttonClass('quiet')", [BT]),
    ('M19', 'the dialog loses its name', B,
     '      aria-labelledby={titleId}\n', '', [BT]),
    ('M20', 'no refetch after a move', L,
     '    await fetchAgain();\n    set({\n      moving', '    set({\n      moving', [LT]),
    ('S1', 'invalidate without cancelling a pending fetch', L,
     'queryClient.cancelQueries({ queryKey }).then(() => queryClient.invalidateQueries({ queryKey }))',
     'queryClient.invalidateQueries({ queryKey })', [LT]),
    ('S2a', 'no out-of-date line', B,
     '      {stale ? (', '      {false ? (', [BT]),
    ('S2b', 'a dropped socket not noticed', L,
     'onDisconnect: () => {\n          set({ socketDown: true });\n        },', 'onDisconnect: () => undefined,', [LT]),
    ('S2c', 'the line cleared before the catch-up fetch', L,
     'void fetchAgain().then(() => {\n            set({ socketDown: false });\n          });',
     'set({ socketDown: false });\n          void fetchAgain();', [LT]),
    ('S2d', 'a refusal because the order moved reads as a generic error', L,
     "    ? 'admin.orders.movedMeanwhile'\n", "    ? errorMessageKey(error)\n", [LT]),
    ('S2e', 'the realtime client does not tell a subscriber the socket dropped', W + 'shared/realtime/realtime.ts',
     '    for (const listener of listeners()) listener.onDisconnect();\n', '',
     ['src/shared/realtime/realtime.test.ts']),
    ('S3a', 'no focus target after a move', L,
     'focus: failure ? state.focus : order.id,', 'focus: state.focus,', [LT]),
    ('S3b', 'focus moved after a refused move too', L,
     'focus: failure ? state.focus : order.id,', 'focus: order.id,', [LT]),
    ('S4a', 'a Placed or Preparing cancel sent at once again', B,
     '                if (move === cancel) dialog.current?.showModal();',
     '                if (move.needsReason) dialog.current?.showModal();', [BT]),
    ('S4b', 'the reason required on every cancel', B,
     'required={cancel.needsReason}', 'required', [BT]),
    ('S4c', 'the reason optional from Out for delivery', B,
     'required={cancel.needsReason}', 'required={false}', [BT]),
    ('S6a', 'the wrap option no longer breaks inside a long word', W + 'shared/ui/classes.ts',
     "'whitespace-normal wrap-anywhere'", "'whitespace-normal'", ['src/shared/ui/classes.test.ts', BT]),
    ('S6b', "a card's buttons no longer break inside a long word", B,
     "'quiet')} wrap-anywhere`}", "'quiet')}`}", [BT]),
    ('S6c', "the dialog's confirm not full width below 400 px", B,
     "${buttonClass('danger-quiet')} max-[400px]:w-full", "${buttonClass('danger-quiet')}", [BT]),
    ('R1', 'the out-of-date line ignores a failed fetch', L,
     "isStale: () => queryClient.getQueryState(queryKey)?.status === 'error' || state.socketDown,",
     "isStale: () => state.socketDown,", [LT]),
    ('R7', 'the board starts out of date until its socket connects', L,
     "let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: false };",
     "let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: true };", [LT]),
    ('S6d', "the board's badge no longer breaks inside a long word", B,
     "{ wrap: true })} wrap-anywhere`}", "{ wrap: true })}`}", [BT]),
    ('S1r', 'the shared wrap option breaks inside a word again', W + 'shared/ui/classes.ts',
     "${wrap ? 'whitespace-normal' : 'whitespace-nowrap'}", "${wrap ? 'whitespace-normal wrap-anywhere' : 'whitespace-nowrap'}",
     ['src/features/orders/OrdersPage.test.tsx']),
    ('S2r', 'connect_error not reported to subscribers', W + 'shared/realtime/realtime.ts',
     "  socket.on('connect_error', (error) => {\n    for (const listener of listeners()) listener.onDisconnect();\n",
     "  socket.on('connect_error', (error) => {\n", ['src/shared/realtime/realtime.test.ts']),
]

rows = []
for mid, name, rel, old, new, tests in MUTANTS:
    if ONLY and mid not in ONLY:
        continue
    path = f'{ROOT}/{rel}'
    original = open(path, encoding='utf-8').read()
    if original.count(old) != 1:
        rows.append({'id': mid, 'mutant': name, 'result': f'NOT APPLIED ({original.count(old)} matches)'})
        print(json.dumps(rows[-1]), flush=True)
        continue
    open(path, 'w', encoding='utf-8').write(original.replace(old, new))
    try:
        run = subprocess.run(['npx', 'vitest', 'run', '--root', 'apps/web', *tests],
                             cwd=ROOT, capture_output=True, text=True, timeout=600)
    finally:
        open(path, 'w', encoding='utf-8').write(original)
    out = run.stdout + run.stderr
    failed = [line.strip() for line in out.splitlines() if line.strip().startswith('×')]
    rows.append({'id': mid, 'mutant': name, 'file': rel, 'tests': tests, 'exit': run.returncode, 'failed': failed[:3]})
    with open(f'{OUT}/mutant-{mid}.txt', 'w', encoding='utf-8') as f:
        f.write(f'{mid} {name}\nfile {rel}\n--- old\n{old}\n--- new\n{new}\ncommand: npx vitest run --root apps/web {" ".join(tests)}\nexit {run.returncode}\n\n{out}')
    print(json.dumps({k: rows[-1][k] for k in ('id', 'exit', 'failed')}, ensure_ascii=False)[:260], flush=True)

json.dump(rows, open(f'{OUT}/mutants.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('survivors:', [r['id'] for r in rows if r.get('exit') == 0 or 'result' in r])
