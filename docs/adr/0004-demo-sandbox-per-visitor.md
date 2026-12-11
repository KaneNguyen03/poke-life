# 0004. Each demo visitor gets a sandbox of their own

- **Status:** Accepted, 2026-11-29 (design approved, [decision 7](../decisions.md)); built in
  plan PR 5 (#30)

## Context

The public demo has to let anyone act as a customer and as an admin. Shared demo accounts would
show one visitor's orders, address and chat to the next, put everyone on one AI quota, and let any
visitor archive the menu (design §6.5).

## Decision

"Try the demo" creates a `Sandbox` that expires after 24 hours, with a guest customer and a guest
admin whose credentials are never shown, and returns a session for the customer. "Open admin view"
issues the admin of the caller's own sandbox into the admin slot
([0003](0003-session-slots-and-refresh-rotation.md)). Every admin query goes through
`scopeFor(actor)`, which shows a sandbox admin their own sandbox plus the read-only seed sandbox.
Catalog writes need a real admin (`admin({ real: true })`). Expired sandboxes are deleted by a
cleanup job, and the cascade removes everything they created. On `main` the job runs only by hand
(`npm run demo:cleanup -w @poke-life/api`); its hourly timer comes with plan PR 21b.

## Consequences

- Every order (and, from plan PR 17, every chat thread) must carry its user's sandbox id (design
  §5.3, `Order.sandboxId = User.sandboxId`). A row that breaks this blocks that sandbox's cleanup,
  because `Order` to `User` is `NoAction`; lines, events, payments and tokens go with the cascade.
- On the public deploy registration is off, so every customer there is a sandbox guest.
- Limits: 5 sandboxes per hour per client IP and 500 alive at once.
- Seed orders, added by plan PR 16 (none on `main` yet), keep the admin board and statistics from
  looking empty; plan PR 21b rebuilds them nightly.

## Links

- [v2 design](../v2-design.md#65-public-demo-sandboxes) §6.5, §5.2 (cascades)
- [Architecture: a demo visitor's sandbox](../architecture.md#flow-3-a-demo-visitors-sandbox-and-its-two-session-slots)
- Pull request #30 (plan PR 5)
