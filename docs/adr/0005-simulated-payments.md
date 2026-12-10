# 0005. Payments are simulated, behind the state machine a real provider would drive

- **Status:** Accepted, 2026-11-29 (design approved, [decision 7](../decisions.md)); built in
  plan PR 8 (#44)

## Context

A portfolio demo cannot take real money, and v1's transaction routes were a source of
authorization holes (v1 inventory S3): any signed-in user could read every payment, and any
customer could mark an order's payment finished through `PATCH /order/:id`. The engineering worth
showing is the payment state machine and its consistency with the order, not a provider's SDK.

## Decision

A card order starts in `AWAITING_PAYMENT` with a `PENDING` payment. The payment page offers "Pay"
and "Decline", which call `POST /payments/:orderId/simulate` (owner only, valid only while the
payment is `PENDING`). The payments module never writes `Order`: it calls
`OrdersService.applyEvent`, which changes the order and the payment in one transaction. A job
cancels card orders left unpaid for 15 minutes. Cash orders start `PLACED` and their payment
succeeds on delivery.

## Consequences

- Both state machines are data in `packages/domain`, tested for every pair.
- A real provider would replace the simulate route with its webhook and keep the rest.
- "Payments never write `Order`" is a design rule that no check enforces today
  ([Architecture](../architecture.md#rules-enforced-by-nothing-today)).

## Links

- [v2 design](../v2-design.md#55-payment-state-machine) §3, §5.4, §5.5
- [Architecture: placing an order](../architecture.md#flow-1-placing-an-order)
- Pull request #44 (plan PR 8)
