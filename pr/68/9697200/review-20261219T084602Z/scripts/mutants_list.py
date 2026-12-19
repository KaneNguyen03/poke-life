W = 'apps/web/src/'
B = W + 'features/admin/orders/OrdersBoard.tsx'
BL = W + 'features/admin/orders/board-live.ts'
RT = W + 'shared/realtime/realtime.ts'
OP = W + 'features/orders/OrderPage.tsx'
BOARD_TESTS = ['src/features/admin/orders/OrdersBoard.test.tsx', 'src/features/admin/orders/board-live.test.ts']
RT_TESTS = ['src/shared/realtime/realtime.test.ts', 'src/features/orders/order-live.test.ts']
OPT = ['src/features/orders/OrderPage.test.tsx', 'src/features/orders/SignInFirst.test.tsx']

MUTANTS = [
    ('M3', 'the dialog confirm drops the reason', B,
     "            void onMove(order, cancel.to, reason);", "            void onMove(order, cancel.to);", BOARD_TESTS),
    ('M4', 'the move request drops the reason', BL,
     "transitionBodySchema.parse({ to, reason })", "transitionBodySchema.parse({ to })", BOARD_TESTS),
    ('M5', 'buttons not disabled while a move is in flight', B,
     "              disabled={moving}\n", "", BOARD_TESTS),
    ('M5b', 'no guard against a second press while a move is in flight', BL,
     "    if (state.moving.includes(order.id)) return;\n", "", BOARD_TESTS),
    ('M6', 'an arrival dropped (onEvent does nothing)', BL,
     "        onEvent: () => {\n          void fetchAgain();\n        },", "        onEvent: () => undefined,", BOARD_TESTS),
    ('M7', 'no catch-up fetch on (re)connect', BL,
     "          void fetchAgain().then(() => {\n            set({ socketDown: false });\n          });", "          set({ socketDown: false });", BOARD_TESTS),
    ('M8', "a failed move's error swallowed", BL,
     "      failure = moveFailureKey(error);", "      void error;", BOARD_TESTS),
    ('M11', 'the live region gains a second status role', OP,
     '<p aria-live="polite" className="sr-only">', '<p aria-live="polite" role="status" className="sr-only">', OPT),
    ('M16', "the board's cache shared between admins", BL,
     "queryKey: ['admin-orders', viewer],", "queryKey: ['admin-orders'],", BOARD_TESTS),
    ('M17', "the card's Cancel drawn quiet", B,
     "buttonClass(move.to === 'CANCELLED' ? 'danger-quiet' : 'quiet')", "buttonClass('quiet')", BOARD_TESTS),
    ('M19', 'the dialog loses its name', B,
     "      aria-labelledby={titleId}\n      className={DIALOG}", "      className={DIALOG}", BOARD_TESTS),
    ('M20', 'no refetch after a move', BL,
     "    await fetchAgain();\n    set({", "    set({", BOARD_TESTS),
    ('R1', "the out-of-date line ignores a failed fetch (only the socket counts)", B,
     "stale={orders.isError || state.socketDown}", "stale={state.socketDown}", BOARD_TESTS),
    ('R2', 'the moved card keeps the focus request (onFocused never called)', B,
     "    heading.current?.focus();\n    onFocused();", "    heading.current?.focus();", BOARD_TESTS),
    ('R3', "the card's heading not focusable (tabIndex dropped)", B,
     "            tabIndex={-1}\n", "", BOARD_TESTS),
    ('R4', 'ORDER_CONFLICT read as a generic error', BL,
     "  'ORDER_INVALID_TRANSITION',\n  'ORDER_CONFLICT',\n", "  'ORDER_INVALID_TRANSITION',\n", BOARD_TESTS),
    ('R5', 'a card stays disabled after its move', BL,
     "      moving: state.moving.filter((id) => id !== order.id),", "      moving: state.moving,", BOARD_TESTS),
    ('R6', 'only a server-side disconnect is reported to subscribers', RT,
     "    for (const listener of listeners()) listener.onDisconnect();\n    if (reason !== 'io server disconnect') return;",
     "    if (reason !== 'io server disconnect') return;\n    for (const listener of listeners()) listener.onDisconnect();", RT_TESTS),
    ('R7', 'the board starts out of date until its socket connects', BL,
     "let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: false };",
     "let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: true };", BOARD_TESTS),
]
