# Spec bar for 13d (written before reading code)

Head 63809001c3d6b33f793a99bc91ca56957e4b7615, main fbb50ed.

## May touch
apps/web/src/features/{checkout,orders,auth}/**, apps/web/src/shared/ui/StatusTimeline*, locale files.

## §7.4.1 main actions (13d rows)
- /checkout no session: "Try the demo" solid; sign-in form "Sign in" quiet
- /checkout signed in / CART_STALE / empty: "Place order" / "Confirm and place order" / "Build a bowl"
- /pay before / paid / declined: "Pay" (Decline quiet) / "See your order" / "Try again"
- /order-placed no session: "Try the demo"; awaiting payment: "Pay now"; otherwise none
- /orders no session: "Try the demo", Sign in quiet; with orders: none (Pay now quiet); none yet: "See the menu"
- /orders/:id no session: "Try the demo", Sign in quiet; awaiting: "Pay now"; otherwise none (Cancel order + Yes cancel it danger-quiet; Keep it quiet)
- /login, /admin/login: "Sign in"; /register: "Create account"

## Timeline (§7.4.6)
Ordered list, 32px brand markers: check past, ring just-arrived, x on danger for Cancelled; brand line joins.
Each event: status word (700), who did it, time muted text-sm. Arrived event on highlight, radius md,
hold --duration-highlight-hold (1000ms), fade over --duration-highlight (2000ms). Reduced motion: stays until next update.

## Badge: Placed/Awaiting surface-muted (clock/card); Preparing accent (pan); Out for delivery brand-soft (bike);
Delivered accent-soft accent-strong text (check); Cancelled danger-soft danger text (x). text-sm.

## Card: surface, radius xl, shadow-md. Panel: surface-muted, radius xl, no shadow (demo entry, order details).
## Choice card: <label> card with radio, name, one-line note; checked brand-soft fill, 2px brand border.
## Form field: label above text-sm 500 ink; input surface 1.5px line-strong radius sm >=44px text-base;
error: 2px danger border, aria-invalid, message below with icon, aria-describedby.
## Highlight: only text, links, main action and timeline marker on highlight (no quiet button / input on it).
## Touch 44x44 below 640px; in-sentence link exempt. Focus 3px focus outline offset 3px.
## One h1 per page, no skipped heading level.
## Type: order title h1 text-3xl below 1024, text-4xl from 1024; other page h1 text-h1-mobile below 1024, 4xl from 1024.
## Order details: 2 columns from 640px.
## Reduced motion: every transition inside no-preference; highlight static until next update.

## Must not change: routes/flows; test ids list; labels/names list; e2e English strings; status/alert roles; markup pinned in Verification.

## Brief extras
shadow-(--shadow-*), max-w-(--container-prose) on CheckoutPage, PayPage, SignInFirst; SessionCheck own size;
one solid action per state pinned by tests; large text 400 cells; loading lines min-h-svh; CLS; motion only via 13a utilities or motion-safe:;
not touched: shared/ui other than StatusTimeline*, theme.css, menu/builder/cart pages, header, e2e/, eslint.config.*.
