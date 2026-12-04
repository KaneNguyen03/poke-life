# What #46 must do, written before reading its code

From the coordinator's brief, design §5.3–§5.5 and §6.1, and the notes it closes.

- N1 read race: an order view (GET /orders/:id, GET /orders, the admin list, the read-back after a transition) comes
  from one snapshot. An order deleted mid-read answers 404 NOT_FOUND (brief), never 500. The test must be
  deterministic (a lock or a trigger holding the read between its statements), not a race that sometimes fails.
- N1 lock: a transition that waits past Prisma's 5 s interactive-transaction limit (P2028) answers an existing code
  telling the client to fetch and retry: 409 ORDER_CONFLICT. Nothing written twice; no partial write.
- N4: PaymentExpiry.run().expired counts every cancel that committed (including one whose order cleanup deletes just
  after). Skip line: order id, code, error class name; never error.message or String(error).
- N5: paymentStatusAfter refuses a cardOutcome unless actor=system and (CARD_PAID, to PLACED) or (CARD_DECLINED,
  to CANCELLED); refusal is the same as the §5.3 refusal (plain Error -> 500), nothing written.
- N8: the writes-limit test enumerates every state-changing route itself; each route not on `writes` is a named
  exception with a reason; a new route with no limit fails the test even with its matrix row (my r5b).
- §5.3–§5.5 of #44 unchanged: payment table, conditional updates, one transaction, 409 ORDER_CONFLICT on a lost race,
  ownership 404 first for simulate, expiry strict 15 min.
- §6.1: no new error code (closed list in packages/contracts errors.ts), writes 60/min per user, errors never
  swallowed, no message bodies/phones/addresses logged.
- Fix route: product paths only, file limit, no harness file, no migration/dependency/domain change.
