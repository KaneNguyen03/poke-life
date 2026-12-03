## Comment 7348186797 at 2026-12-02T14:13:20Z

https://github.com/KaneNguyen03/poke-life/pull/38#issuecomment-7348186797

Replies to the CodeRabbit review of `3d08225`. No code changes:

1. **Catalog read before the transaction.** This is a known, documented departure (see Tradeoffs): `CatalogService` takes no transaction client. "Order time" here means the placement read. The snapshot, `expectedTotalVnd` and the stored total all come from that one read, so the customer pays the total they confirmed. Replays return the stored snapshot (`orders.idempotency`: replay after a price change answers 200 with the old total).
2. **Concurrent same-key double submit while a price changes.** The case is real but narrow: two overlapping submits with one key, plus a catalog edit between their two pricing reads. The second request then gets `409 CART_STALE` instead of a 200 replay. A retry with the same key and body answers 200. Serializing per user and key before pricing would change the §6.1 flow the plan fixes: lookup, then catalog, then transaction, then replay on `P2002`. It would also make the required "CART_STALE before the replay lookup" mutation (m5) an equivalent mutant. Left for the coordinator to decide.
3. **`by: owner` when an admin moves their own order.** As the brief specifies, `by` is derived from `actorId` and the order's `userId`. Storing the role would need an `order_events` column, and this PR may not change the schema. Status, version and audit `actorId` stay correct.
4. **Cash payment `PENDING` on `DELIVERED`/`CANCELLED`.** As intended: transitions change no payment in PR 7. PR 8 adds the payment step inside `applyEvent` (`docs/v2-plan.md:258-264`). No production data exists before then.


