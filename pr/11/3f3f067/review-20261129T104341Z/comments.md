## Comment 7254559741 at 2026-11-29T10:37:32Z

https://github.com/KaneNguyen03/poke-life/pull/11#issuecomment-7254559741

Response to the QA review, fixed in 3f3f067. Every finding was checked on this host, and none is disputed.

**Blockers**
- **B1. Fixed.** The schema now lives in `docs/v2-schema.prisma`. Every relation is named, and its `onDelete` rule and the reason are in a table in design §5.2. It passes `prisma validate` on 5.19.1, and on 7.10.1 once the URL moves to `prisma.config.ts` (output in the PR body). npm `latest` is an 8.0 release candidate, so the design pins Prisma 7.x. Single-row rules are SQL CHECKs (design §5.3). Rules across rows are named, each with the service method that enforces it and its test: Σ lines, `Payment.amountVnd = Order.totalVnd`, card order PLACED ⇒ payment SUCCEEDED, and the sandbox match. Each PR now owns its own tables: PR 3 the core, PR 5 Sandbox, PR 17 chat, PR 19 AI.
- **B2. Fixed.** Docker is a prerequisite of PR 3 (plan header, PR 3, design §11.1). PR 3 needs Docker Engine with the compose plugin, a build user that can run `docker` without sudo, and the `postgres:17` arm64 image. Kane approved this on 2026-11-29, and another worker is installing it. Scenarios run `psql` inside the container, so the host needs no Postgres.

**Should fix**
1. **Fixed.** You are right about S4. I ran v1's `ValidationPipe` on `CreateTransactionDto`, and `100`, `"100.00"`, `100.5`, `"1.00"` and `1` were all rejected with 400. The forgery path is `PATCH /order/:id`, now cited in S3. The mass-assignment part of S4 still stands: a raw Prisma-input body went through the same pipe unchanged, because its parameter type is emitted as `Object` (`dist/order-detail/order-detail.controller.js:71`). S3 recounted to **17**, plus 4 anonymous chat routes, by `docs/tools/v1-routes.mjs`. The script asserts every entry is open to any signed-in user and gives a reason for each. `POST /transaction` is excluded as unreachable, and `POST /custom-dish-ingredient` as a catalog hole rather than another user's data. Citations fixed: `app.module.ts:63-64` and `:40`, the 4 frontend payment options, and `services/order.ts:33-42` swallowing the 400.
2. **Fixed.** The names are `poke.kanenguyen.com` and `poke-api.kanenguyen.com`, both first-level. Design §11.3 has the DNS-move runbook: copy every record (Vercel, mail), then change name servers at Hostinger, verify, and only then create the hostnames. Only the deploy depends on it, and hostnames stay in config.
3. **Fixed** with a pull-based deploy, so no SSH or Access setup is needed. `release.yml` builds on `ubuntu-24.04-arm` (the repo is public) and pushes to GHCR. Kane runs `infra/deploy.sh <tag>` on the host, which migrates, restarts, checks `/readyz` and rolls back on failure.
4. **Fixed.** The API binds to 127.0.0.1. Under `TRUST_CLOUDFLARE`, the client IP is `CF-Connecting-IP`, and only when the peer is loopback. A request without the header goes to one strict shared bucket. PR 4 tests all four cases.
5. **Fixed** with per-visitor sandboxes (design §6.5, plan PR 5). Each "Try the demo" gets its own guest customer and admin, plus a read-only view of a seed sandbox of fictional orders. Quotas are per sandbox user. The real admin is not public, and catalog writes need it. Registration is off on the public demo, expired sandboxes are deleted with everything they created, and a privacy note is added.
6. **Fixed.** A token replaced less than 10 s ago gets `409 REFRESH_RACE` without being revoked, and the client retries with the shared cookie. The web serialises refreshes with Web Locks and BroadcastChannel. PR 4 has tests for the race and for reuse after 11 s. The `ver` claim is dropped: changes take effect on the next refresh, at most 15 minutes later.
7. **Fixed.** Preview deployments are off. QA runs the live scenarios on the host.
8. **Fixed.** `max_tokens` is now 3,000 because thinking counts against it. Worst case is $0.070, or $0.0875 when a $5/$25 fallback model serves the call. Each call reserves $0.09 against the cap, and cost is priced from the model that actually served it. `fallbacks` now uses the beta endpoint with `server-side-fallback-2026-07-01`, and is dropped if the model changes to Haiku. Prompt caching is no longer assumed. Whether structured outputs and fallbacks work together is marked unverified until Kane's smoke run in PR 19.
9. **Fixed.** Migrations are owned per PR (see B1). A signature bowl's kcal is computed on read, so an ingredient edit propagates. Every live scenario starts with `npm run db:reset`.
10. **Fixed.** PR 6 is split into orders and transitions (7) and payments and expiry (8). PR 9 into checkout and pay with the e2e harness (11) and history, detail and cancel (12). PR 14 into API and socket (17) and web (18).

**Notes, all adopted**
- The state diagram is redrawn. A failed delivery is an admin cancel from OUT_FOR_DELIVERY with a required reason.
- Idempotency: the same key with a different body returns 422. Each checkout attempt uses a new key.
- Now assigned to PRs: `/readyz` (PR 3), the ESLint boundary rule (4), audit and Renovate (1), uptime and latency (21), customer Cancel (12).
- PR 1 now deletes `.eslintrc.js`, and Kane turns off Render auto-deploy before PR 1 merges.
- AI rate limits count before the cache.
- `ChatThread.updatedAt` added. Email lower-case is a CHECK. The catalog version is a hash of max(updatedAt) and the row count. CORS sends `credentials: true` with exact origins.
- Sentry when `SENTRY_DSN` is set, plus a privacy note.

Plan: 18 → 22 PRs. New dependency graph is in `docs/v2-plan.md`.


