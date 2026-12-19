W = 'apps/web/src/'
B = W + 'features/admin/orders/OrdersBoard.tsx'
BL = W + 'features/admin/orders/board-live.ts'
RT = W + 'shared/realtime/realtime.ts'
CL = W + 'shared/ui/classes.ts'
BOARD_TESTS = ['src/features/admin/orders/OrdersBoard.test.tsx', 'src/features/admin/orders/board-live.test.ts']
RT_TESTS = ['src/shared/realtime/realtime.test.ts', 'src/features/orders/order-live.test.ts']
BADGE_TESTS = ['src/shared/ui/classes.test.ts', 'src/features/orders/OrdersPage.test.tsx', 'src/features/orders/OrderPage.test.tsx'] + BOARD_TESTS

MUTANTS = [
    ('R1', 'the out-of-date line ignores a failed fetch (socket only)', BL,
     "    isStale: () => queryClient.getQueryState(queryKey)?.status === 'error' || state.socketDown,",
     "    isStale: () => state.socketDown,", BOARD_TESTS),
    ('R2', 'the moved card never clears its focus request (onFocused dropped)', B,
     "    heading.current?.focus();\n    onFocused();", "    heading.current?.focus();", BOARD_TESTS),
    ('R7', 'the board starts out of date until its socket connects', BL,
     "let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: false };",
     "let state: BoardState = { moving: [], failures: {}, focus: null, socketDown: true };", BOARD_TESTS),
    ('T1', 'the shared wrap option breaks inside a word again (S1 undone)', CL,
     "${wrap ? 'whitespace-normal' : 'whitespace-nowrap'}", "${wrap ? 'whitespace-normal wrap-anywhere' : 'whitespace-nowrap'}", BADGE_TESTS),
    ('T2', "the board's badge no longer breaks a long word", B,
     "className={`${statusBadgeClass(order.status, { wrap: true })} wrap-anywhere`}", "className={statusBadgeClass(order.status, { wrap: true })}", BADGE_TESTS),
    ('T3', 'connect_error not reported to subscribers (S2 undone)', RT,
     "  socket.on('connect_error', (error) => {\n    for (const listener of listeners()) listener.onDisconnect();\n",
     "  socket.on('connect_error', (error) => {\n", RT_TESTS),
    ('T4', 'the board component ignores isStale (the line never shows)', B,
     "stale={live.isStale()}", "stale={false}", BOARD_TESTS),
    ('T5', 'a failed fetch counted as stale only while the socket is also down', BL,
     "    isStale: () => queryClient.getQueryState(queryKey)?.status === 'error' || state.socketDown,",
     "    isStale: () => queryClient.getQueryState(queryKey)?.status === 'error' && state.socketDown,", BOARD_TESTS),
]
