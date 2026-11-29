# Review 6102522550 on #11

- Reviewed commit: `3f3f067cb2e78b38ad489056b17d0bc3e22ad6d5`
- Submitted: 2026-11-29T10:43:41Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/11#pullrequestreview-6102522550

Independent QA review by a Claude Opus 5.5 agent working for Kane. It covers commit `3f3f067` (`docs/v1-inventory.md`, `docs/v2-design.md`, `docs/v2-plan.md`, `docs/v2-schema.prisma`, `docs/tools/v1-routes.mjs`). It is the second pass, after my first review on `b2ff34c`. I did not write these documents and did not change the PR branch.

## Verdict: **pass with conditions**

A build agent can start **PR 1 now**, and PRs 2 and 3 after it. Nothing below changes them. Four Should-fix items each have to be settled before a later PR starts: an environment step before PR 3, and doc edits before PRs 4, 5, 6 and 17. No item blocks PR 1, so there are no Blockers.

---

## 1. My two Blockers

### B1, schema: closed, with one wrong `onDelete` (see SF-A)

- `DATABASE_URL=… prisma validate --schema docs/v2-schema.prisma` on Prisma 5.19.1 prints **"The schema at s.prisma is valid 🚀"**. I did not check 7.10.1.
- I generated the SQL with `prisma migrate diff --from-empty --to-schema-datamodel` (352 lines, 19 foreign keys) and applied it to a throwaway `postgres:17` container.
- Real deletes then tested the `onDelete` table in design §5.2:
  - **`Order → User` NoAction works as claimed.** A sandbox with a guest, the guest's order and an `OrderEvent` whose actor is the guest admin deletes cleanly. Result: 0 users, 0 orders.
  - **`ChatMessage → User (sender)` NoAction breaks the sandbox cleanup.** See SF-A.
- Not caught by validation, but acceptable as named service rules (§5.3 table, design lines 129-135): a guest's order with `sandbox_id NULL` can be stored. If one ever is, it blocks that sandbox's cleanup permanently, because the `orders_user_id_fkey` delete fails, which I checked. The same holds for a chat thread whose `sandbox_id` differs from its customer's. Payment method and status combinations (for example cash with `FAILED`) are not constrained either. The `sandbox.scope.spec` test is the right guard. Make it also assert that cleanup succeeds after every flow that writes rows.
- Nit: `User.passwordHash` has no `@map`, so the column comes out as `"passwordHash"` (line 26 of the generated SQL). That breaks the snake_case rule in design §5.1. My first fixture insert failed on exactly this.

### B2, Docker on the host: closed for a new login, not closed for agents started by the running Orca server

Here is what I ran, and what each result says about the docker-group question:

| Check | Result |
|---|---|
| `getent group docker` | `docker:x:988:ubuntu`. `ubuntu` **is** a member. `/etc/group` was changed at 10:29:00 UTC. |
| `os.getgrouplist('ubuntu', …)`, which is what a new login gets through `initgroups` | `[1001, 4, 24, 27, 30, 104, 988]`. It includes docker. |
| `sg docker -c '…'` (new group credentials, no sudo) | `docker compose version` → v5.8.1. `docker compose up -d --wait` with `postgres:17` → healthy. `psql select version()` → `PostgreSQL 17.12 … aarch64`. The image is `arm64`. Then `compose down -v`. |
| This agent's own process (`/proc/$$/status`) | `Groups: 4 24 27 30 104 1001`, without 988. `docker ps` → `permission denied … docker.sock`. My process started at 10:38:21, *after* the group change, but it inherits its groups from the long-running Orca server. |

**Answer:** both reports are true about different processes. The installing worker is right that `ubuntu` is in the group, and any new login session can run `docker compose` without sudo. The author is right in practice: every agent the current Orca server starts, including new ones, still lacks the group. A PR 3 build agent would get `permission denied`. See SF-B.

I removed every container I started (`docker ps -a --filter name=qa-` is empty). The `postgres:17` image is still on the host, as PR 3 expects.

## 2. My ten Should-fix items

| # | Status | Evidence |
|---|---|---|
| 1 Inventory numbers | **Closed** | `node docs/tools/v1-routes.mjs <v1-2024 checkout>` prints `handlers: 69 anon: 12 any: 36 admin: 21` and `S3 count: 17 (+ 4 anonymous chat routes, S1)`, and every entry's assertion passes. These figures match inventory lines 72 and 120 and design §12 (line 442). I checked the 21 `admin` entries: each has both `@Roles(UserRole.Admin)` and `@UseGuards(RolesGuard)`. The S4 correction (line 121) matches my run. `dist/order-detail/order-detail.controller.js:71` is `__metadata("design:paramtypes", [Object])`, as cited. The citation fixes (`app.module.ts:63-64` and `:40`, the 4 payment options, `services/order.ts:33-42`) are correct. Nit: the script's usage comment uses `git worktree add`, while my run used a plain checkout. Either works. |
| 2 DNS and certificate | **Closed** | Hostnames are `poke` and `poke-api` (both first-level). Design lines 397-406 give the DNS-move steps, including the grey-cloud Vercel apex and the mail records. |
| 3 Release path | **Closed**, two notes | Pull-based deploy (lines 414-424), building on `ubuntu-24.04-arm`. The repo is `PUBLIC` (`gh repo view`). Notes: a GHCR package pushed with `GITHUB_TOKEN` starts private, so the runbook needs either `docker login ghcr.io` on the host with a read-only token, or the package made public. The PR 21 rollback scenario is covered under SF-E. |
| 4 Client IP | **Not closed in effect** | The rule in design line 196 trusts `CF-Connecting-IP` "only when the peer is loopback". In the topology of §11.3, the peer is never loopback. See SF-C. |
| 5 Demo accounts | **Closed, new issue** | Per-visitor sandboxes (§6.5) solve the sharing problem. Two sessions for one visitor in one browser do not work. See SF-D. |
| 6 Refresh race | **Closed** | Lines 206-210: a 10 s grace window returning `409 REFRESH_RACE`, Web Locks and BroadcastChannel, PR 4 tests at 11 s, and `ver` dropped. Note: if a rotate response is lost on the network, the client never gets the new cookie, retries with the old one, and is revoked after 10 s. That is rare and acceptable, but it is worth one sentence in the design. |
| 7 Preview deploys | **Closed** | Line 412: previews off through `git.deploymentEnabled`. QA runs on the host. |
| 8 AI cost and parameters | **Closed**, two notes | Line 336: `max_tokens` 3,000. Line 337: the beta endpoint with `server-side-fallback-2026-07-01`, pricing from the model that served the call, and the parameter dropped for Haiku. The arithmetic is right: 2,500 × $4/M + 1,200 × $20/M ≈ $0.034; + 3,000 × $20/M → $0.070; at $5/$25 → $0.0875; $5 / $0.035 ≈ 142 calls; $5 / $0.0875 ≈ 57 calls. Notes: (a) line 338 says 2,500 tokens "may be below the model's minimum cacheable prefix". The minimum for Opus 5.5 is 512 tokens (prompt-caching reference). The decision not to rely on caching still stands because of the 5-minute TTL. (b) A refusal *mid-stream* is billed at normal rates, and the fallback that rescues it is billed too. One call can therefore cost up to about $0.07 + $0.0875, which is more than the $0.09 reservation. The workspace spend limit is the backstop, so this is a Note. |
| 9 Plan vs design | **Closed**, new dependency issue | Lines 114 and 144 and the plan header line 10: migrations owned per PR, kcal computed on read, `db:reset` before every scenario. The new issue is SF-F. |
| 10 PR size | **Closed for 6, 9 and 14**, new oversize issue | They became 7/8, 11/12 and 17/18. New oversize: see SF-G. |

All the Notes I listed in the first review are adopted. I checked each one: state diagram (lines 148-155), idempotency 422 (line 193), `/readyz` in PR 3, ESLint boundary rule in PR 4, audit and Renovate in PR 1, uptime in PR 21, Cancel in PR 12, `.eslintrc.js`, Render, `ChatThread.updatedAt`, the email CHECK, catalog version, CORS credentials, and Sentry.

## 3. Should fix (each settled before the PR named)

**SF-A. Sandbox cleanup fails once a guest has chatted (before PR 17).** I loaded the generated schema into Postgres 17 and built one sandbox with a guest customer, a thread, and one message from that customer. `DELETE FROM sandboxes` then fails with:
`update or delete on table "users" violates foreign key constraint "chat_messages_sender_id_fkey" … Key (id)=(…0001) is still referenced from table "chat_messages"`.
The NoAction check on `chat_messages.sender_id` runs when the cascade deletes the users, which is *before* the thread cascade removes the messages. The reason given in design line 111 ("messages go with their thread") does not hold, and the end-of-statement argument made for `Order → User` does not carry over. The hourly cleanup would then fail for every sandbox that used chat, which is the main flow of PR 18. Deleting the sandbox's threads first and then the sandbox works; I tested that order. Fix it in one of three ways:
- make the cleanup job delete `chat_threads … WHERE sandbox_id = $1` before the sandbox;
- make that FK `DEFERRABLE INITIALLY DEFERRED` in hand-written SQL;
- or use Cascade.

Then add a PR 17 test: "cleanup of a sandbox whose customer and admin both sent messages succeeds".

**SF-B. Agents started by Orca cannot use Docker yet (environment, before PR 3).** Facts in section 1. Before PR 3 starts, restart the Orca server from a new login of `ubuntu`, or reboot, so that new agents inherit the docker group. Alternatively, have PR 3's scripts call `sg docker -c …`, which I do not recommend. Also update design lines 376 and 453 and plan line 15, which still say Docker "is being installed".

**SF-C. The client-IP rule does not hold in the documented production topology (before PR 4).** Design §11.3 publishes the API container on `127.0.0.1:3000`, and `cloudflared` runs on the host as a systemd service. I reproduced that layout: a `postgres:17` container with `log_connections=on`, published on `127.0.0.1:55433`, contacted from the host over TCP. The server logged `connection received: host=172.17.0.1`, which is the Docker bridge gateway (`docker inspect` gives `gw=172.17.0.1`), not loopback. Under design line 196, every production request would therefore fall into "the shared bucket with the strictest limit". That repeats the original SF4 failure. Pick one of these and make PR 4's test cover it:
- trust `CF-Connecting-IP` from a configured proxy address or CIDR (the compose network's gateway);
- run `cloudflared` inside the compose network and trust that container's address;
- or run the API with `network_mode: host`.

PR 21's live scenario should then show two different `CF-Connecting-IP` values landing in two separate rate-limit buckets.

**SF-D. "Switch to admin view" in a second window cannot coexist with the customer view (before PR 5 and PR 9).** The browser holds one refresh cookie (`Path=/api/v1/auth`, one name), and design line 209 hands new access tokens to every tab over `BroadcastChannel`. So a switch in one window replaces the customer's session in *every* window of that browser: at the next refresh, or straight away through the hand-off. A private window cannot reach the same sandbox, because `/switch` requires an existing session in that sandbox. Yet the live scenarios of PR 13 (line 241: "in a private window, use the same sandbox's admin session"), PR 14 (line 251) and PR 18 (line 291: "open admin view in a second window") all depend on both roles being visible at once. That side-by-side view is also the strongest demo moment. Decide the mechanism:
- role-scoped cookies (for example `rt_c` and `rt_a`, with the tab remembering its role) and a hand-off keyed by role;
- or a one-time "open admin view" link that starts a separate session in a new browser context.

Then rewrite those three scenarios to use it.

**SF-E. Three live scenarios would pass even if the change were broken.**
- PR 21 (line 348): pointing `DATABASE_URL` at a closed port makes `deploy.sh` fail at step 2 (`prisma migrate deploy`) *before* it restarts anything. "The previous container is still serving" then holds whether or not rollback works. Make the scenario fail *after* the restart (for example an image whose `/readyz` returns 503). Also state that rollback cannot undo a migration that has already been applied, so migrations must stay backward-compatible for one release.
- PR 9 (line 195): the two-tab, 16-minute check also passes with no Web Lock at all, because the 409 grace path rescues it. It is fine as a smoke test, but the lock itself is only proven by the unit test.
- PR 5 (line 138): cleanup is tested before chat exists, so SF-A cannot show up there. Add the PR 17 test from SF-A.

**SF-F. The `DEMO_READ_ONLY` guard comes before the routes it protects (before PR 6).** PR 5 (line 134) adds "the `DEMO_READ_ONLY` guard for catalog writes". The catalog write routes arrive in PR 6, which depends only on 2 and 4 and is listed as parallel with 5 (line 60). PR 6's tests have no sandbox-admin rows, so catalog writes can merge with no sandbox check, and it is first tested in PR 15. Make PR 6 depend on 5, and add "sandbox admin → 403 `DEMO_READ_ONLY`" to PR 6's matrix rows.

**SF-G. PR 4 is now the largest PR, and PR 9 and PR 21 will not fit 600 lines.**
- PR 4 has grown to auth with rotation and race grace, reuse detection, the Zod pipe, the problem+json filter, a policy decorator with a boot check, client IP, rate limits, the matrix harness, and the ESLint boundary rule (lines 111-118).
- Suggested split: 4a `feat(api): http foundation`, with the pipe, filter, policy guard, client IP, rate limits and matrix harness; then 4b `feat(api): auth`.
- PR 9 (shell, i18n, API client with Web Locks, auth pages, demo entry, admin layout, menu) and PR 21 (eight separate deliverables) should be split the same way. At least say that PR 21's scripts and runbook may exceed the line target.

## 4. Notes

- **Kane's decisions are recorded correctly:** the cuts (design line 21, §13 line 452), Docker (§13 line 453), and the hostnames plus DNS move (§13 line 454, §11.3). **Nothing before PR 21 depends on the DNS move.** The only mentions are §6.2 (a same-site argument, hostnames from config) and §11.3, and plan line 333 separates writing PR 21 from running it. Two exceptions sit at the end: `uptime.yml` (PR 21) will raise issues until the deploy is live, and PR 22's "public demo p95" (design line 445) cannot be measured until Kane has deployed. PR 22 therefore depends on the deploy, not only on PR 21 merging. Say so.
- **No PR covers these:**
  - the production admin seed from `ADMIN_EMAIL`/`ADMIN_PASSWORD` (design line 249), and keeping the dev accounts out of the production seed;
  - the nightly restore of the *seed sandbox* (design line 429). PR 21 lists only the catalog reset.
- **Guest tokens outlive their sandbox.** A guest's access token stays valid for up to 15 minutes after the sandbox is deleted. Requests that write rows would hit a foreign-key error unless the auth guard checks that the user still exists, or treats a missing user as 401.
- **The seed sandbox's 60 days of orders** should be generated relative to the reset time. Otherwise the default 30-day statistics window is empty within a month.
- **Open question 1** (AI key and budget, line 458) is correctly deferred to before PR 19.

## What I could not verify

- Prisma 7.10.1 validation. I only had 5.19.1.
- The live Claude API: no key. The AI facts are from the Claude API reference bundled with Claude Code.
- GHCR push and pull, the `ubuntu-24.04-arm` runner, and the Cloudflare and Vercel steps. None was run.
- How a *real* new SSH or console login behaves. I had no password or key for `ubuntu@localhost`. I used `getgrouplist` and `sg`, which follow the same `/etc/group` path.
- Whether the Orca server can be restarted without disturbing other sessions.

