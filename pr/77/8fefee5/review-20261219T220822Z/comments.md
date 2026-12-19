## Comment 7874561999 at 2026-12-19T20:56:02Z

https://github.com/KaneNguyen03/poke-life/pull/77#issuecomment-7874561999

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- pre_merge_checks_walkthrough_start -->

<details>
<summary><strong>Pre-merge checks: <sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> 1</strong></summary>
<dl>
<dd>
<br>

<strong><sup><picture><img src="https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-counter-failed-14-v2.svg" width="14" height="14" align="middle" alt="Failed" title="Failed"></picture></sup> Failed checks: 1 warning</strong>

| Check | Details |
| :- | :- |
| ![Warning](https://storage.googleapis.com/coderabbit_public_assets/pre-merge-checks-warning.svg)&nbsp;Technical Debt Is Declared | The check asks whether this change adds technical debt that the pull request body does not name. The PR's own commits (e358bf0 to 8fefee5, on top of main at fbb50ed) add the chat module, migration, co…<br><br>**Resolution:** Name the narrowed completeness check in the pull request body, with its location: `apps/api/src/modules/realtime/realtime.gateway.int.test.ts`, the test "lists every event a gateway of the app handles…", and the `MATRIX.event` type. State t… |

<details>
<summary><strong>Full details: Technical Debt Is Declared</strong></summary>
<dl>
<dd>
<br>

**Explanation**

The check asks whether this change adds technical debt that the pull request body does not name. The PR's own commits (e358bf0 to 8fefee5, on top of main at fbb50ed) add the chat module, migration, contracts, tests and docs. Most debt-like items are named in the body: - The body's Tradeoffs and "Left" items name the body limit counting UTF-16 units, the missing ack when the store throws, and the B-gets-403 admin route. - The body names the departures from docs/v2-design.md: `chat.send` carries `threadId`, and the gateway emits `chat.message` without the `chat.message_created` bus event. It points to docs/architecture.md for both. - The body names the deferred chat screens ("No screen; plan PR 18 builds the drawer and the inbox"). - The in-memory rate limiter matches design §6.1 (single instance), so it is not a new departure. - The Sender FK is Cascade, as design §5.2 and the schema require. - The CHECK, indexes and models match docs/v2-schema.prisma and design §5.3. I found no TODO, skipped or `.only` test, and no new `eslint-disable` or `@ts-ignore` in the chat diff. One change is not named. In `apps/api/src/modules/realtime/realtime.gateway.int.test.ts`, the completeness test was narrowed: - Before: every key of `SOCKET_EVENT_POLICIES` had to appear in the realtime `MATRIX`, and the `MATRIX.event` type was `keyof typeof SOCKET_EVENT_POLICIES`. - After: `MATRIX.event` is typed as `typeof ORDER_WATCH | typeof ORDER_UNWATCH`. The check now compares the realtime matrix only with `RealtimeGateway`'s own events. The policy keys are compared with the events of all gateways. As a result, `chat.send` is exempt from the realtime matrix. Its coverage sits in `chat.int.test.ts` (`expect(handled).toEqual([CHAT_SEND])`), so behaviour is still tested. However, the completeness check is now weaker: a future event need not have a matrix row in any gateway test. The PR body does not mention this change. Its Blast Radius and Verification sections do not name it. Other points I checked and did not count as debt: the README does not describe the chat cleanup cascade (design §6.5), but the README on main does not describe the order cascade either, so this predates the PR. The `scopeFor(actor, access)` signature difference is already on main.

**Resolution**

Name the narrowed completeness check in the pull request body, with its location: `apps/api/src/modules/realtime/realtime.gateway.int.test.ts`, the test "lists every event a gateway of the app handles…", and the `MATRIX.event` type. State that `chat.send` coverage lives in `apps/api/src/modules/chat/chat.int.test.ts`. Alternatively, restore the original assertion that every `SOCKET_EVENT_POLICIES` key appears in a matrix, and let `chat.send` rows sit in a matrix that the test can see. Either route leaves the body naming each debt item with its location.

</dd>
</dl>
</details>

</dd>
</dl>
</details>

<!-- pre_merge_checks_walkthrough_end -->

<!-- autopilot:start -->
- [ ] <!-- {"checkboxId":"2708ad07-9f24-4260-9c11-7dc76a49f2e3"} --> <strong title="Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts">Autofix</strong> · Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts
<!-- autopilot:end -->
<!-- tips_start -->



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=77)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

<details>
<summary><strong>Share</strong></summary>
<dl>
<dd>
<br>

- [X](https://twitter.com/intent/tweet?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A&url=https%3A//coderabbit.ai)
- [Mastodon](https://mastodon.social/share?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A%20https%3A%2F%2Fcoderabbit.ai)
- [Reddit](https://www.reddit.com/submit?title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&text=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code.%20Check%20it%20out%3A%20https%3A//coderabbit.ai)
- [LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fcoderabbit.ai&mini=true&title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&summary=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code)

</dd>
</dl>
</details>

<!-- tips_end -->

<!-- verify_invitation_start -->
### CodeRabbit Verify

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->
<!-- verify_invitation_end -->

## Comment 7874863402 at 2026-12-19T21:17:19Z

https://github.com/KaneNguyen03/poke-life/pull/77#issuecomment-7874863402

## Verification at `8fefee5`

Logs: [build evidence](https://github.com/KaneNguyen03/poke-life/tree/8f61240f8f2350bebcf4741b046d3577907974da/pr/77/8fefee5/build-20261219T211625Z) (mutations, planted runs, clean clones, isolation table, migration lines) · live on [`8fefee5`](https://github.com/KaneNguyen03/poke-life/tree/063fd31a036f870672a9b0b8b2dbf082a277187e/pr/77/8fefee5/live-20261219T210023Z) and [`a36423f`](https://github.com/KaneNguyen03/poke-life/tree/de92a8df8c467706f29d7072e9460879506458a3/pr/77/a36423f/live-20261219T205606Z)

### CI on `8fefee5`, every job by name

[CI run](https://github.com/KaneNguyen03/poke-life/actions/runs/50538992759): `lint`, `typecheck`, `unit`, `build`, `api` (int: 30 files, 294 tests), `migrate-diff`, `e2e`, `audit` pass. [planted-defects run](https://github.com/KaneNguyen03/poke-life/actions/runs/50538992845): `planted-defects` (59/59 caught; `p72-lint-module-edge-chat` new in this change, CAUGHT), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest` pass. [pr-guards run](https://github.com/KaneNguyen03/poke-life/actions/runs/50538992817): `plan-scope`, `pr-title`, `guards-selftest`, `harness-change`, `secret-scan` pass. `docs-links`, `defect-register`, `agent-guard`, `qa-scripts` pass. CodeRabbit: skipped. The first head, `a36423f`, failed `api` ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/50538682152)) on "opens one thread for a customer whose first calls arrive together"; `8fefee5` is the fix.

### Clean clone of `8fefee5` merged with `main` (`scratch.sh new`), exit codes

| npm ci | lint | typecheck | test | build | lint after build | db:reset | migrate diff | test:int | test:e2e | guards self-test | module table | doc links | defect register | planted self-test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 (855 tests) | 0 | 0 | 0 | 0 | 0 (294) | 0 (19) | 0 (90/90) | 0 | 0 | 0 | 0 (30/30) |

Each step started at a 1-minute load of 6 or less. `plan-scope --base origin/main`: exit 0 (4 paths outside 17's, all under `## Scope`). `pr-title`: exit 0.

### Migration `20261219195646_chat`

Comment lines are Prisma's only: `-- CreateTable` ×2, `-- CreateIndex` ×3, `-- AddForeignKey` ×4, unedited, no `/* Warnings */` block. Then one hand-written line, no comment: `ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_body_length" CHECK (char_length("body") BETWEEN 1 AND 2000);`. Sender FK `ON DELETE CASCADE`. `prisma migrate diff --exit-code`: 0 locally and in CI; a fresh `db:reset` applies it (live log, step 01).

### Isolation, caller × endpoint or event

| Endpoint or event | Signed out | Customer A (owner) | Customer B | Sandbox-1 admin | Sandbox-2 admin | Real admin |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /chat/thread` | 401 | 200, A's thread | 200, B's own thread (another id) | 403 | 403 | 403 |
| `GET /chat/thread/messages` | 401 | 200, A's messages | 200, none of A's | 403 | 403 | 403 |
| `GET /admin/chat/threads` | 401 | 403 | 403 | 200: sandbox 1 and seed | 200: seed only, no sandbox-1 or real thread | 200: all |
| `GET /admin/chat/threads/:id/messages`, A's thread | 401 | 403 | 403 | 404 | 404 | 200 |
| same, sandbox-1 thread | 401 | 403 | 403 | 200 | 404 | 200 |
| same, seed thread | 401 | 403 | 403 | 200, staff read marker unchanged | 200, staff read marker unchanged | 200, marker set |
| `chat.send`, no `threadId` | handshake refused `UNAUTHENTICATED` | ok, own thread | ok, own thread | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` |
| `chat.send`, A's thread | refused | ok | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` | ok |
| `chat.send`, sandbox-1 thread | refused | `NOT_FOUND` | `NOT_FOUND` | ok | `NOT_FOUND` | ok |
| `chat.send`, seed thread | refused | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` | ok |
| `chat.send`, unknown thread | refused | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` | `NOT_FOUND` |
| `chat.send` with `senderId` of another user | refused | stored with A as sender | stored with B as sender | (admin: stored with the admin as sender) | | |
| `chat.message` of a sandbox-1 customer's message | no socket | nothing | nothing | receives | nothing | receives |
| `chat.message` of A's message | no socket | receives (own) | nothing | nothing | nothing | receives |

Every signed-in caller: an empty, blank, 2,001-character or NUL body, a malformed `threadId` and a non-object payload are `VALIDATION_FAILED`; 2,000 characters are stored. Sandbox customers 1 and 2 answer as the customer columns in the authz matrix.

### Rate limit, ack and broadcast

- 5 messages from one user over two sockets accepted, the 6th acked `{ok: false, code: "RATE_LIMITED"}`, not stored, not emitted; still refused at +9,999 ms, accepted at +10,000 ms; customer B accepted meanwhile. The limit is per user (`limiter.hit(actor.userId, …)` in `ChatGateway`), across sockets.
- A refused `chat.send` is acked `{ok: false, code}` (`VALIDATION_FAILED`, `RATE_LIMITED`, `NOT_FOUND`) and nothing is stored or emitted; an accepted one is acked `{ok: true, message}` after it is stored, then emitted.
- `chat.message` goes to `user:{customerId}`, `admins:real` and `admins:{thread.sandboxId}`. Third clients that must get nothing: customer A, customer B and sandbox 2's admin for a sandbox-1 message; both sandbox admins and customer B for a real customer's message. They got nothing.

### Each new test red once

40 wrong changes, each alone, each against the test it is for: 39 red. The 40th, `admin-list-unscoped` against the authz matrix, stays green because the matrix checks status codes only; the same change is red in `chat.int.test.ts`. Table: `mutations.md` in the build log. Among them: sender FK `NO ACTION` fails cleanup on `chat_messages_sender_id_fkey`; `BETWEEN 1 AND 2001`, `BETWEEN 2 AND 2000` and a dropped CHECK fail `schema.int.test.ts`; limit 4 or 6, window 9,999 or 10,001 ms, and a key per socket fail the rate-limit test; a second event on `ChatGateway` fails the matrix test, and one on any gateway not in `SOCKET_EVENT_POLICIES` fails the realtime test.

### Planted case `p72-lint-module-edge-chat`

`node evals/planted/run.test.mjs`: 30/30, exit 0; with the case folder moved aside, 29/30, exit 1 (`apps/api/src/modules/chat: no planted lint case`). `node evals/planted/run.mjs --only p72-lint-module-edge-chat`: CAUGHT, exit 0. With `{ files: ['src/modules/chat/**'], rules: { 'poke/module-boundaries': 'off' } }` added to `packages/config/eslint/index.js` (scratch, never committed): SURVIVED, exit 1.

### Live scenario (plan 17), from `npm run db:reset`

| Pass condition (plan PR 17, Live) | Expected | Actual (log) | Result |
| --- | --- | --- | --- |
| `npm run db:reset` | exit 0 | exit=0, 3 migrations applied, `20261219195646_chat` among them (01-reset) | pass |
| Demo started, admin session opened | 201, 204, admin token | 201 CUSTOMER; 204; 200 ADMIN of the same sandbox (03) | pass |
| Customer sends "Is the salmon fresh today?" | ack ok | `{"ok":true,...,"fromStaff":false}` (03) | pass |
| Admin's `GET /admin/chat/threads` lists the thread as unread | `unread: true` | 200, one thread, `"unread":true` (03) | pass |
| Admin client receives the message within 2 s | < 2000 ms | 81 ms (03) | pass |
| Admin's reply reaches the customer client | received | received, `fromStaff: true`, 18 ms (03) | pass |
| Sandbox's `expires_at` set to 20 minutes ago, cleanup run | 1 row updated, 1 sandbox deleted | `UPDATE 1` (05); `"deleted":1` (06) | pass |
| Thread and messages gone | 0 threads, 0 messages | before: 1 sandbox, 2 users, 1 thread, 2 messages (04); after: 0, 0, 0, 0 (07) | pass |

Overall: pass on `8fefee5`, and on `a36423f` (586 ms, 89 ms).


## Comment 7874886009 at 2026-12-19T21:18:57Z

https://github.com/KaneNguyen03/poke-life/pull/77#issuecomment-7874886009

@coderabbitai review

