# Review 6102465295 on #11

- Reviewed commit: `b2ff34c1d41c8e11e25a81ab32af280dfc70c166`
- Submitted: 2026-11-29T10:25:51Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/11#pullrequestreview-6102465295

Independent QA review by a Claude Opus 5.5 agent working for Kane. I did not write these documents. Nothing on the PR branch was changed.

**Scope of this review:** v1 code at tag `v1-2024` (`fcd7c0a`), `poke-life-fe` at `746eace` (cloned read-only to /tmp), the three docs at the PR head, the section 7 baseline re-run on this host, `dig` for the domain, the Cloudflare docs, and the Claude API reference.

## Verdict: **pass with conditions**

The inventory is mostly accurate and the design is strong in the places that matter most: one validation layer, server-side totals, state machines as data, an authorization matrix, and 404 for resources the caller does not own. Two things must be settled before PR 3, the first PR that writes a schema or needs a database (see the Blockers). The Should-fix items can land as edits to these docs before the PR each one affects.

---

## Blockers (must change before any code is written)

**B1. The schema sketch is not a valid Prisma schema, and it leaves foreign keys and delete rules undecided.** PR 3 is told to build "the Prisma schema from §5.2" (plan line 74). I extracted the block from `docs/v2-design.md:95-271`, expanded the one-line enums, and ran `prisma validate` (Prisma 5.19.1). It fails with 7 errors, one per back-relation: `User.orders`, `Product.recipe`, `Order.lines`, `Order.events`, `Order.payment`, `OrderLine.ingredients`, `ChatThread.messages` ("missing an opposite relation field"). Several references have no relation at all, so no FK would be created: `ProductIngredient.ingredientId`, `OrderLine.productId`, `OrderLineIngredient.ingredientId`, `OrderEvent.actorId`, `ChatThread.customerId`, `ChatMessage.senderId`, `AiUsage.userId`. v1's integrity defects began the same way: `Users`↔`Customers` had no FK (inventory line 78). Before PR 3, the design must state every relation and its `onDelete` behaviour. For example, should an `OrderLineIngredient` → `Ingredient` FK use `Restrict`, given that ingredients are archived and never deleted? It must also state which CHECKs go in the first migration. Rules that fit one row, such as `kind = 'PRODUCT'` ⇔ `productId IS NOT NULL`, can be CHECKs. Rules that span rows, such as `subtotalVnd = Σ lines`, `Payment.amountVnd = Order.totalVnd`, and "card order in PLACED ⇒ payment SUCCEEDED", must be named as enforced in the service and covered by tests.

**B2. No PR from 3 onward can run its live scenario on this host, because there is no database.** `which docker psql postgres` finds nothing, and `/usr/lib/postgresql` does not exist. PR 3's live scenario is `npm run db:up` against `infra/compose.dev.yml`, and every later live scenario needs that database. Open question 2 (design line 543) and PR 17 frame "install Docker" as a production-deploy decision to be made at PR 17. It is in fact needed at PR 3. Kane must decide before PR 3 how local Postgres runs here: Docker Engine, or native `postgresql-17` from apt. Both need sudo, so a worker agent cannot do it under the current limits.

## Should fix

**SF1. Two inventory security numbers are wrong, and they feed the README's headline metric.**
- *S4 payment forgery is wrong.* `POST /transaction` uses `CreateTransactionDto`, not a raw Prisma input. The DTO puts `@IsDecimal()` (which needs a string) and `@Min(1)` (which needs a number) on `amount` (`src/transaction/dto/create-transaction.dto.ts`), and `transform` has no implicit conversion (`src/main.ts:66-70`). I ran Nest's `ValidationPipe` with v1's installed packages on `100`, `"100.00"` and `100.5`. All three were rejected with 400, so no transaction can be created through this route. The forgery v1 really allows goes through `PATCH /order/:id` (any customer, `order.controller.ts:175-177`), which sets order and transaction to `Finished` (`order.service.ts:425-426`). That is already covered under S3/D5.
- *The S3 count of "23" does not match its own list.* The list adds up to 19: customer 5, order 4, transaction 3, order-detail 4, review 2, custom-dish-ingredient 1. Take away `POST /transaction`, which cannot be reached, and 18 remain. Design §12 (line 534) carries "23 (+4)" into the before/after table, and PR 18 says every number must reproduce. Fix the count, or list the 4 endpoints that are missing.
- Smaller citation errors: `src/app.module.ts` has 68 lines, so `:141` (AtGuard) is really `:63-64` and `:118` (MONGODB_URI) is really `:40`. The frontend offers 4 payment options, not 2 (`cod`, `bank_transfer`, `credit_card`, `e_wallet`; `src/pages/check-out.tsx:41-70`). That does not change C2.

**SF2. The domain's DNS is not on Cloudflare, and the proposed API hostname is not covered by the free certificate.**
- `dig NS kanenguyen.com` → `ns1/ns2.dns-parking.com`. The SOA is `dns.hostinger.com`, so DNS is on Hostinger. The apex points at Vercel (`216.198.79.1`, `server: Vercel`).
- A Cloudflare Tunnel public hostname is a proxied CNAME to `<UUID>.cfargotunnel.com`, and it must live in a zone in the same Cloudflare account (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/routing-to-tunnel/dns/). A CNAME (partial) setup "is only available to customers on a Business or Enterprise plan" (https://developers.cloudflare.com/dns/zone-setups/partial-setup/). On the free plan, the whole zone's nameservers must therefore move to Cloudflare, and the existing records (apex → Vercel, anything else) must be recreated there. §11.3's prerequisites ("create the two DNS records") leave this out.
- Universal SSL covers the apex and first-level subdomains only. Deeper names "are not covered" and need Advanced Certificate Manager (paid) (https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/). `api.poke.kanenguyen.com` is second-level, so the "$0" claim in option A is wrong as written. Use a first-level name such as `poke-api.kanenguyen.com`. It is still same-site with `poke.kanenguyen.com`, so the SameSite=Lax reasoning in §6.2 still holds. Update open question 1 to match.

**SF3. The release workflow cannot reach the host the way §11.3 (line 519) describes, and it has no image source.** SSH from a GitHub-hosted runner through Cloudflare Access needs four things the docs never mention: one more tunnel hostname for SSH (which depends on SF2's zone move), an Access application with a service token stored in GitHub secrets, `cloudflared access ssh` as the runner's ProxyCommand, and an SSH user on the host for deploys. "Pulls the tagged image" names no registry, and no PR builds and pushes an image. PR 17 only builds one in CI. Building `linux/arm64` on the default x86 runner uses QEMU emulation, which is slow and works against the 8-minute CI target. Name the registry (for example GHCR), add the publish step, build on an `ubuntu-24.04-arm` runner, and either write out the Access setup or choose a pull-based deploy on the host.

**SF4. Behind the tunnel, every client has the same IP.** `cloudflared` connects to `localhost:3000`, so `req.ip` is `127.0.0.1` for every request. As written, the limits in §6.1 and §9.4 turn into global limits: sign-in 10/min, and AI 30/day "per IP". One visitor can lock everyone out. The design must read `CF-Connecting-IP`, trust only the local proxy, and add a test for it.

**SF5. The public demo accounts break the isolation the design is built to prove.** Everyone who uses `customer@demo.poke` shares one order history, one support thread and one AI quota: "15 per day per user" becomes 15 per day for all visitors. If `admin@demo.poke` is also public (PR 18 publishes "the demo accounts"), any visitor can read every customer's name, phone and address, read every support chat, and archive the menu until the nightly reset. Decide the demo model before PR 4. Options: per-visitor throwaway accounts or guest sessions for customers, and either a read-only "demo admin" policy or an admin account that is not public.

**SF6. Refresh-token reuse detection will sign out real users.** With two tabs open, or two requests that get a 401 together, the same cookie is sent twice. The second request looks like reuse and revokes the whole family (§6.2). PR 7's "single-flight refresh" only coordinates within one tab. Add a short grace window in which the replaced token returns the same successor, or a cross-tab lock (Web Locks or BroadcastChannel), and add a test for it in PR 4. Separately, the access token carries a `ver` claim (§6.2) that nothing in the schema backs. Either add a `tokenVersion` field to `User` or drop the claim.

**SF7. Vercel preview deployments cannot be used for QA under this auth design.** §11.3 says every PR gets a preview deployment for QA. Preview URLs are `*.vercel.app`, which is cross-site to the API, so the SameSite=Lax refresh cookie is never sent, and those origins are not on the CORS allowlist. The design also does not say which API or database a preview would call. Either drop that claim, or define a preview API and an origin pattern for previews.

**SF8. The AI cost limits and parameters do not hold up against the API docs.** Checked against the Claude API reference: the model id `claude-opus-5-5`, the $4 / $20 per MTok prices, cache reads at $0.20, `output_config.format` with `enum` in the schema, and `output_config.effort: "low"` are all correct. Haiku 5.5 at $0.10 / $0.50 is exactly 40× cheaper, so that claim is right too. What does not hold:
- On Opus 5.5, thinking cannot be turned off, and thinking tokens count against `max_tokens` and are billed as output. With `max_tokens` 2,000, the structured JSON may be cut off (`stop_reason: "max_tokens"`). The cost estimate counts about 1,200 visible output tokens and no thinking.
- "$0.03 at most" is not a maximum. The cap is 2,000 × $20/M = $0.040 of output, plus a cold cache write of about 2,500 × $4 × 1.25/M ≈ $0.0125, which totals about $0.05. That is exactly PR 15's pass bar ("cost under $0.05"). The cache has a 5-minute TTL, so with sparse demo traffic most calls will be cache writes, not reads.
- `fallbacks: "default"` only works with the beta header `server-side-fallback-2026-07-01` on the beta messages endpoint, and the design does not mention it. When a fallback runs, it bills at the fallback model's rates (Opus 5 or Opus 4.8, $5 / $25), so `costMicroUsd` must be priced from the model that actually served the call (`response.model` / `usage.iterations`), not a single constant. Haiku 5.5 has no server-side fallback at all, so open question 3's switch must drop the `fallbacks` parameter.
- What I could not confirm: I used the Claude API reference bundled with Claude Code (cached 2026-11-03), not a live fetch of platform.claude.com.

**SF9. The plan and the design contradict each other in three places.**
- PR 3 builds the full §5.2 schema, which already includes `AiUsage`, `ChatThread` and `ChatMessage`. PR 15 then says it adds `AiUsage` in its own migration, and PR 14 creates chat tables without listing the Prisma schema in its allowed paths. Pick one approach.
- PR 5's live scenario changes an *ingredient's* `kcalPerPortion` and expects the product's `kcal` to go up by 40. The design only recomputes product kcal "on every recipe write" (design line 157, plan line 94). Say that an ingredient edit also recomputes every product that uses it, or compute product kcal when it is read.
- PR 5's live scenario leaves salmon at 200 kcal in the seeded database. The 480 and 705 figures in PRs 6, 8 and 9 assume 180. Every live scenario should start by re-seeding.

**SF10. Three PRs do not fit one session or 600 lines.**
- PR 6 covers orders, payments, idempotency, the expiry job, events, admin list and transition endpoints, and matrix rows.
- PR 9 covers checkout, the pay page, history, detail, the Playwright harness and a CI job.
- PR 14 covers the chat API, socket events, the customer drawer and the admin inbox.
- Suggested splits: 6 → orders and transitions / payments and expiry. 9 → checkout and pay / history and detail with the e2e harness. 14 → API and socket / web.

## Notes

- **Inventory claims confirmed.**
  - Security and integrity: S1, S2 (the `{userId, role}` vs `user.sub` mismatch is real; Prisma treats `undefined` as "no filter", https://www.prisma.io/docs/orm/prisma-client/special-fields-and-types/null-and-undefined), S5, S6, S7, D1 through D7.
  - Sampled: C1, C5, C7, M1, M3, M4, the endpoint count (69, counted by decorator), and the frontend claims C2, the cart filter, and tokens in `localStorage`. One more frontend detail: `services/order.ts:33-42` swallows the 400, so checkout fails with no message.
- **Baseline re-run on this host (Node 26.13.1).** Backend: `npm ci` passes, build passes, Jest gives 20 failed / 1 passed / 1 test, ESLint gives 3 errors, `tsc --noEmit` gives 1 error, and `npm audit --omit=dev` gives 28 (2 critical, 16 high). Frontend: `npm audit --omit=dev --package-lock-only` gives 26 (19 high). All match the inventory. I did not re-run the frontend build or lint, or time the backend build.
- **State diagram.** In design lines 289-292, the cancel arrows sit under PREPARING and OUT_FOR_DELIVERY. The table allows cancel from PLACED and PREPARING, not from OUT_FOR_DELIVERY. Fix the drawing. Also decide how a failed delivery gets recorded.
- **Idempotency.** A repeated `Idempotency-Key` with a different body should return 422, not the first result. A retry after a declined card payment returns a cancelled order.
- **Planned but assigned to no PR.**
  - `/readyz`, which PR 17 uses.
  - The ESLint `no-restricted-imports` module-boundary rule.
  - The `npm audit --audit-level=high` CI check and Renovate (design §4, §10).
  - The uptime check behind the §12 "p95 < 300 ms" metric.
  - A customer-facing Cancel button.
- **Smaller plan details.**
  - PR 1's delete list leaves the v1 `.eslintrc.js` behind.
  - If Render still auto-deploys from `main`, turn it off before PR 1.
  - PR 16's "4th request within a minute is rate-limited" could be answered from the response cache. Say whether the cache comes before or after the limit.
- **Schema nits.**
  - `ChatThread` has no `updatedAt`, which breaks the design's own convention.
  - "Stored lower-cased" email needs `citext` or a CHECK.
  - The AI cache key uses a "catalog version" that has no field in the schema.
  - CORS has to send `credentials: true` with an exact origin for the cookie to work. The design does not say so.
- **Scope.** The cuts are sound and match what the goal needs. Two things are missing for a "senior" case study: error tracking or uptime monitoring beyond pino logs, and a privacy note for a public demo that collects addresses and phone numbers. Nothing kept looks unnecessary.

## What I could not verify

- The live Claude API: no key was used, and the facts above come from the bundled reference.
- Whether the "other project" on this host already uses a Cloudflare account. No `cloudflared` binary, service or config is visible to this user.
- Oracle security-list rules.
- Anything that needs a running database, since none exists here.
- Frontend build and lint, which I did not re-run.

