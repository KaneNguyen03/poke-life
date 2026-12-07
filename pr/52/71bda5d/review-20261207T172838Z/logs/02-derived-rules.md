# Rules derived from the design before reading the gateway or its tests

Written 2026-12-07 at 15:57 UTC, from docs/v2-design.md §8, §6.3, §6.5 only (main 25b0b9b).

Sources:
- §8: rooms `user:{id}`, `admins:{sandboxId or "real"}`, `order:{id}`. Joining `order:{id}` is
  checked for ownership or admin scope. `order.updated {id, status, at}` goes to the order room,
  the owner and the admins in scope. Anonymous sockets are not allowed.
- §6.3: a resource the caller does not own is answered as not found (404), so a refused join must
  not tell "not yours" from "does not exist".
- §6.5: `scopeFor` for a real admin is `{ sandboxId: null }` and filters nothing; for a sandbox
  admin it is the rows of their own sandbox or of the seed sandbox. Orders go through `scopeFor`.
  A sandbox admin cannot transition seed orders (write scope), but reads them.

Three orders: X = customer A's order in sandbox 1; S = an order in the seed sandbox (owner a seed
customer); R = a real order (sandboxId null, owner a real customer).

"recv" = receives `order.updated` for that order without asking (user/admin rooms);
"join" = may join `order:{id}` (and then receives through that room too).

| Actor               | X recv | X join | S recv | S join | R recv | R join |
| ------------------- | ------ | ------ | ------ | ------ | ------ | ------ |
| anonymous           | no (no socket) | no | no | no | no | no |
| customer A (sbx 1)  | yes (owner) | yes | no | no | no | no |
| customer B (sbx 1)  | no     | no     | no     | no     | no     | no     |
| real admin          | yes    | yes    | yes    | yes    | yes    | yes    |
| sandbox-1 admin     | yes    | yes    | yes    | yes    | no     | no     |
| sandbox-2 admin     | no     | no     | yes    | yes    | no     | no     |

Consequences to test:
- The real admin's read scope covers every order, so the real admin must receive sandbox orders'
  events too: sending every event to `admins:real` matches `scopeFor(realAdmin,'read')` if, on
  main, it filters nothing.
- A sandbox admin's read scope includes the seed sandbox, so a seed order's event must reach every
  live sandbox admin (`admins:<seed id>` joined by each sandbox admin, or equivalent).
- A refused join: same answer for B on X and for an unknown id.
