## Comment 7463335347 at 2026-12-06T19:22:49Z

https://github.com/KaneNguyen03/poke-life/pull/50#issuecomment-7463335347

Answers to CodeRabbit's review of afb7964 (no code change):

- **A misattributed cache entry on the detail route:** this is the same point as last round's history note, and the same answer applies. `/orders/:id` reads through `orderQuery` from #47, which `/pay/:id` and `/order-placed/:id` already share. A fix means binding each response to the principal whose token fetched it, inside the shared client (`apps/web/src/shared/api/`), outside section 12 and the brief's paths. The page cannot check it either: `OrderView` has no owner field. It needs one tab signed into a second account mid-request, then back into the first within the cache's lifetime. Sandbox guests cannot sign back in. I will pass it on as a follow-up for the client.
- **"Pay now" after an unconfirmed cancel of an unpaid order:** left as is. The brief's decision 2 refetches only after `409 ORDER_INVALID_TRANSITION` and leaves the order as it was after any other failure. The pay page fetches the order itself, and the API refuses a payment on a cancelled order (`409`, after which the pay page fetches again). As the review says, at worst the action shown is stale; no charge follows.


