# Mutation run at 6380900 (web unit suite, `npx vitest run` in apps/web; baseline 457 passed, exit 0)
Each applied alone, run, restored with git checkout HEAD (restored clean every time). Logs: mutants/summary*.json, run.log, run2.log; per-mutant logs in scratch logs/mutants.

| id | change | unit | e2e |
|---|---|---|---|
| M1 | useArrivedEvent starts with seen [] (newest event highlighted on first load) StatusTimeline.tsx:35 | survived | not run (e2e checks no highlight? no) |
| M2 | bg-highlight dropped from the arrived row StatusTimeline.tsx:68 | killed (2) | |
| M3 | fade never switched on (setFading(false)) StatusTimeline.tsx:51 | survived | |
| M4 | bg-highlight only under motion-safe (dropped under reduced motion) | killed (2) | |
| M5 | hold delay class removed from ARRIVED_FADE | killed (1) | |
| M6 | "Cancel order" still shown at PREPARING OrderPage.tsx:49 | killed (2) | |
| M7 | "Try again" missing after decline PayPage.tsx:88 | killed (2) | |
| M8 | order page total = subtotal OrderPage.tsx | killed (1) | |
| M9 | checkout summary total = subtotal | killed (2) | |
| M10 | default payment initial="SIMULATED_CARD" CheckoutPage.tsx:229 (main's line) | survived | every e2e checks a method explicitly (fixtures.ts:191, ordering.spec.ts:197,240,286) |
| M11 | data-testid cart-stale renamed | survived | killed: ordering.spec.ts 2 failed |
| M12 | en "Place order" -> "Place the order" | killed (1) | |
| M13 | data-action confirm-cancel renamed | survived | killed: orders.spec.ts 1 failed |
| M14 | AuthForm always h1 (two h1 beside the demo) AuthForm.tsx:35 | survived | |
| M15 | signed-out /orders/:id loses its h1 OrderPage.tsx:285 | survived | |
| M16 | min-h-svh off "Loading your orders…" OrdersPage.tsx:138 | survived | |
| M17 | min-h-svh off "Loading your order…" OrderPlacedPage.tsx:50 | survived | |
| M18 | list badge wrap removed OrdersPage.tsx:89 | survived | |
| M19 | order page badge wrap removed OrderPage.tsx:128 | survived | |
| M20 | session line text-sm removed SessionCheck.tsx:19 | survived | |
| M21 | radio aria-labelledby removed (name = label + note) fields.tsx:62 | survived | e2e getByLabel is a substring match: would pass |
| M22 | transition-colors -> transition-[background-color] (the S1 fix) | survived (expected) | |
| M23 | "See this order" dropped from cancelled order-placed OrderPlacedPage.tsx:93 | survived | |
| M24 | DemoEntry loses empty:hidden SignInFirst.tsx:12 | survived | |
| M25 | CART_STALE panel back to danger-soft CheckoutPage.tsx:245 | survived | |
| M26 | theme.css --duration-highlight-hold 0ms | killed (theme.test token vs reference tokens.css) | |
| M27 | Choice defaultChecked flipped fields.tsx:61 (PR-rewritten line) | survived | as M10 |
| M28 | orders "Pay now" solid | killed (1) | |
| M29 | order-placed "See this order" solid | killed (1) | |
| M30 | pay "Pay" quiet | killed (1) | |
| M31 | order summary bare shadow-lg | killed (#64 guard) | |
| M32 | pay card max-w-prose | survived | |
| M33 | bare transition-colors (outside motion-safe) | killed (1) | |
| M34 | details panel without sm:grid-cols-2 | survived | |
| M35 | arrived row keeps check marker | killed (1) | |

What pins the highlight's times now: theme.test.ts "sets every token ... to its value in the reference tokens.css" pins 1000ms/2000ms (M26 killed); StatusTimeline.test.tsx:88-95 pins that ARRIVED_FADE names both tokens under motion-safe (M5, M33 killed). Nothing pins that the fade is switched on after mount (M3) or not on first load (M1).
