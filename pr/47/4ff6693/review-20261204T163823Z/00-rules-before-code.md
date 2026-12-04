# Rules derived from design §6.1 + coordinator decision 2, written before reading the code

Attempt = one press of "Place order" with one body. Same key + same body -> API replays the first order (201 then 200).
Same key + different body -> 422 IDEMPOTENCY_KEY_REUSED.

| Sequence | Key it must carry | What must be shown | orders rows |
| --- | --- | --- | --- |
| double click on Place order | one press = one attempt: second click blocked (button disabled in flight) or same key + same body | the one order (pay page for card / confirmation for cash) | 1 |
| resend after a network failure (unchanged body) | the same key | a retryable error, then the order once it goes through | 1 |
| CART_STALE confirmation | the same key, body with expectedTotalVnd = totals.totalVnd | the new total and a Confirm before anything is sent | 1 |
| 422 on that confirmation | the first request committed under that key: resend the FIRST body under the same key (replay) | the first order, never an error saying it failed | 1 |
| second order after a declined card | a new key (a returned order ends the attempt) | a new pay page for a new order | 2 (first CANCELLED/FAILED) |
| reload of /checkout while a request is in flight | new visit -> new key; the in-flight request may still commit | checkout with the cart still full (cart empties only when this tab sees PLACED); never "placed" for an order not placed | 1 per press |
| Back after an order, then Place order again | new visit -> new key | card: a second order (cart kept until PLACED); cash: cart already empty, nothing to place | 1 per press |

Invariants: no sequence creates two orders from one press; nothing shows an order as placed that is not.
Cart empties only when this tab sees PLACED, by writing { lines: [] }.
Web total = sum(line totals) + 15,000 fee = API totalVnd.
