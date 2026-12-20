# Large text on narrow phones (head ec47e0d)

Root font size set to 100/150/175/200 %; each cell is the sideways overflow in px of: the customer page with the drawer open (page / dialog), the same page with the drawer closed, and the admin inbox with a thread open. 0 everywhere means no page scrolls sideways.

## en

| width | 100 % | 150 % | 175 % | 200 % |
|---|---|---|---|---|
| 320 | ok | ok | ok | ok |
| 340 | ok | ok | ok | ok |
| 360 | ok | ok | ok | ok |
| 375 | ok | ok | ok | ok |
| 390 | ok | ok | ok | ok |

## vi

| width | 100 % | 150 % | 175 % | 200 % |
|---|---|---|---|---|
| 320 | ok | ok | ok | ok |
| 340 | ok | ok | ok | ok |
| 360 | ok | ok | ok | ok |
| 375 | ok | ok | ok | ok |
| 390 | ok | ok | ok | ok |

Targets under 44 x 44 at 390 px (en): drawer none, inbox none; page outside: only the visually hidden skip link.
Targets under 44 x 44 at 390 px (vi): drawer none, inbox none; page outside: only the visually hidden skip link.
Focus ring on the drawer's Send after Tab: {'element': 'BUTTON Gửi', 'matches': True, 'outline': 'solid 3px rgb(31, 90, 166)', 'offset': '3px'}
