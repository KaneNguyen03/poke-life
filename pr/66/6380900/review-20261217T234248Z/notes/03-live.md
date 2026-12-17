# Live scenario at head 6380900 (dev server, after npm run db:reset), one context, one demo session
Logs: <review-dir>/live/*.json ; captures in captures/.

- Try the demo 201. Bowl summary "924 kcal 186,000 ₫". Checkout total 410,000 ₫, cart count 4, default radio CASH_ON_DELIVERY, solid ["Place order"], h1 ["Checkout"].
- Cash order: order-placed PLACED 410,000 ₫, solid [], cart count 0.
- Order page: total 410,000 ₫, delivery 15,000 ₫, Placed, 0 arrived rows on first load, events [Placed] by [automatically], Cancel shown, solid [], h1 ["Order #1"].
- Admin POST transition PREPARING 200; Preparing shown 211 ms after call; Cancel gone; arrived PREPARING.
  bg: full rgb(255,241,201) to 1030 ms after the row appeared; 1500: a 0.94; 2000: 0.55; 2500: 0.082; 3000: 0; 3200 transparent.
  transition: colors | delay 1s | duration 2s.
- Reduced motion: OUT_FOR_DELIVERY arrived: full highlight at 0,1,2,3.2,5,10,20 s; transition-duration 0s. Next update DELIVERED: OFD row clear, DELIVERED highlighted.
- /orders with 1 order: 1 card, solid [], h1 Your orders.
- Card order: /pay payable 174,000 ₫, cart count 1 (cart kept), solid [Pay], POST /api/v1/orders body keys [address, contactName, expectedTotalVnd, lines, paymentMethod, phone] + idempotency-key header.
- Decline: "The card was declined, and the order is cancelled.", Try again 1, cart count still 1, solid [Try again].
- /login with demo session: h1 Sign in, solid [Sign in], header shows Demo guest + Sign out. /register demo: h1 Create an account, solid [Create account]. /admin/login: h1 Admin sign-in, solid [Sign in].
- Signed out: /login, /register, /admin/login same; /orders: h1 Your orders, h2 Sign in, solid [Try the demo]; /orders/:id same; /checkout: h1 Checkout, h2 [Sign in, Your order], solid [Try the demo].
- TODO compare with main: cart emptied timing, /login with session, requests.
