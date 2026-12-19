# Review 6426703580 on #77

- Reviewed commit: `8fefee57a05ec2513bb9673e88cd2fd18a54a8e1`
- Submitted: 2026-12-19T22:08:22Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/77#pullrequestreview-6426703580

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 8fefee57a05ec2513bb9673e88cd2fd18a54a8e1, run in a scratch clone of that commit merged with `main` `c99d447` (a fast-forward: the head already contains it), with its own database and ports.

**Pass with conditions.** Every check passes on this head, and isolation holds in every cell of my matrix: every caller, route and event, with a listening socket in each wrong room. But a `chat.send` whose store throws gets no ack (S1), and four behaviours the PR adds have no test that fails without them (S2).

Logs, redacted (every address, port, database name and path masked): [review logs](https://github.com/KaneNguyen03/poke-life/tree/f35e2dec852e68cc9207880e3e000cf0b1384e32/pr/77/8fefee5/review-20261219T220444Z).

### What I ran

Each heavy step started at a 1-minute load of 6 or less (one at a time, gated by a script in the logs).

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0, 855 tests (11 + 191 + 116 + 537) |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Reset from empty | `npm run db:reset` | exit 0, `20261219195646_chat` applied after the two earlier migrations |
| Schema drift | `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | exit 0, "No difference detected." |
| Migration = Prisma's output | `prisma migrate diff --from-schema <main's schema> --to-schema <head's schema> --script`, diffed with the migration less its CHECK line | identical (diff exit 0): the 9 comment lines are Prisma's headers, unedited, no `/* Warnings */`; the hand-written line (`migration.sql:47`) has no comment and copies nothing from the init migration's `-- Row rules` |
| Constraints as stored | `pg_get_constraintdef` on both tables | `CHECK (((char_length(body) >= 1) AND (char_length(body) <= 2000)))`, as §5.3; all four FKs `ON DELETE CASCADE` (thread→user, thread→sandbox, message→thread, message→sender), as §5.2 and `docs/v2-schema.prisma:297-314` |
| Models | `git diff origin/main… -- apps/api/prisma/schema.prisma` | `ChatThread`, `ChatMessage`, `User.chatThread/chatMessages`, `Sandbox.chatThreads` as `docs/v2-schema.prisma:81-82, :118, :286-318`, without its `//` comments |
| Integration | `npm run test:int -w @poke-life/api` | exit 0, 30 files, 294 tests |
| End to end | `npm run test:e2e` | exit 0, 19 passed |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 |
| Module table | `module-table.test.mjs`, `module-table.mjs` | exit 0, 15 rows match `EDGES` |
| Doc links | `doc-links.test.mjs`, `doc-links.mjs --list` | 15/15; exit 0 |
| Planted self-test | `node evals/planted/run.test.mjs` | 30/30, exit 0 |
| Planted case | `node evals/planted/run.mjs --only p72-lint-module-edge-chat` | CAUGHT, exit 0 (`2:8 error Module "chat" may not import module "orders" (design §6.6) poke/module-boundaries`) |
| Planted case, rule off for `chat` only | `{ files: ['src/modules/chat/**'], rules: { 'poke/module-boundaries': 'off' } }` added to `apps/api/eslint.config.js` (scratch only), same command | SURVIVED, exit 1 (lint exit 0) |
| Scope | `plan-scope.mjs --title … --body-file <body> --base origin/main --head HEAD` | exit 0: 19 changed, 4 outside, each under `## Scope` |
| Title | `PR_TITLE=… node scripts/guards/pr-title.mjs` | exit 0 |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..8fefee5`; `no-env-files.sh` | 8 commits, no leaks; no tracked env file |
| CI on this head | `gh pr checks 77`; [CI run](https://github.com/KaneNguyen03/poke-life/actions/runs/50538992759) | 22 jobs pass; `api` ran the 13 chat tests on `8fefee5`; CodeRabbit "skipping" |

The agent guard (#69) refused one command: printing the clone's `.env` (its key-file rule). That is right, and the review did not need it (`npm run dev:env -- --get` gave every value). It refused nothing the review needed.

### Live scenario (plan PR 17), from `npm run db:reset`, with my own socket clients

Built API (`node dist/main.js`) on the clone's own port and database, and two socket.io-client 4.8.4 clients written for this review (`scripts/probe.mjs` in the logs).

| Pass condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| `npm run db:reset` | exit 0 | exit 0, the chat migration applied from an empty schema | pass |
| Demo and its admin session | 201, admin token | 201; admin-session 204; refresh 200, `ADMIN` of the same sandbox | pass |
| Customer sends "Is the salmon fresh today?" | ack ok | `{"ok":true,…,"fromStaff":false}` | pass |
| Admin's `GET /admin/chat/threads` lists it unread | `unread: true` | 200, one thread, `"unread":true` | pass |
| Admin client receives it within 2 s | < 2,000 ms | 115 ms | pass |
| Admin's reply reaches the customer client | received | received, `fromStaff: true`, 50 ms | pass |
| `expires_at` 20 minutes back, cleanup | `UPDATE 1`, deleted 1 | `UPDATE 1`; `{"event":"sandbox_cleanup",…,"deleted":1}` | pass |
| Thread and messages gone | 0, 0 | before 1 sandbox, 2 users, 1 thread, 2 messages; after 0, 0, 0, 0; by thread id 0 and 0 | pass |

### Who receives what (my own matrix)

Callers: customer A (sandbox 1), customer B (sandbox 2), R (a real customer), sandbox 1's admin (A's), sandbox 2's admin, the real admin, a signed-out socket, a socket with a bad token, and a socket of A's kept open after A signed out. One listening socket per caller stayed open through every send.

- **`chat.send`**, 6 senders × 5 targets (no `threadId`, A's thread, B's, R's, an id that does not exist): 30 rows, 30 as expected. Customers write only to their own thread, sandbox admins only to their sandbox's, the real admin to any existing thread. Every other case is `NOT_FOUND`, the same answer for another's thread and for none.
- **`chat.message`**: each accepted message reached exactly the thread's customer (both of A's sockets), the real admin and the thread's sandbox admin. Every other socket, in every wrong room, received nothing (0 wrong deliveries in 30 rows). The signed-out and bad-token sockets were refused at the handshake (`UNAUTHENTICATED`) and received nothing.
- **HTTP**, 7 callers × 8 cells: customers get 200 on their own thread and messages only, and 403 on every admin route. Admins get 403 on the customer routes. Sandbox 1's admin lists and reads A's thread only, with 404 on B's, R's and an unknown id; sandbox 2's admin is the mirror. The real admin gets all three and 404 on the unknown id. A malformed id is 400, and a signed-out caller gets 401 everywhere. B's 403 is the same for A's thread and for an id that does not exist.
- **Spoofing**: A's `chat.send` with B's `senderId` and `customerId` and sandbox 2's `sandboxId` was stored in A's thread with A as sender, and went only to A's rooms. Sandbox 2's admin naming sandbox 1 (`sandboxId`, another `senderId`) got `NOT_FOUND`, and so did B naming A (`customerId`, `senderId`). `?sandboxId=` on the admin list and `?customerId=` on the messages route are 400; on `GET /chat/thread` it is ignored, and B gets B's own thread.
- **A's socket after sign-out**: a refresh then answers 401 `REFRESH_REUSED`, but the open socket still receives A's thread and sends, and a new socket with the same access token connects. That is the design's rule: §6.2 makes a revocation take effect at the next refresh, at most 15 minutes later, and per §8 the server disconnects at token expiry (`realtime.gateway.ts:112-117`).
- **Room joins**: rooms are joined once at the handshake (`realtime.gateway.ts:110-111`) and left on disconnect. An admin's scope cannot change within a token's life. Cleanup deletes only sandboxes expired more than 15 minutes ago, so a socket in a sandbox's rooms is gone before the sandbox is.
- **Opening a thread at once** (the race CI found): 4 `chat.send` at once on 2 sockets of a customer with no thread, 10 `GET /chat/thread` at once, and a GET racing a send. Every answer was ok, with one thread per customer in the table.
- **Rate limit, live**: 5 sends across two sockets of one user ok, the 6th `RATE_LIMITED`. At the first message's `createdAt` + 9,900 ms `RATE_LIMITED`, at + 10,100 ms ok. The exact +9,999 / +10,000 ms edges are pinned by the PR's test with a manual clock, and the window ±1 mutants are killed (m20 below; the author's 9,999).
- **Body lengths**: 2,000 astral characters (4,000 UTF-16 units) accepted and stored with `char_length` 2,000; 2,001 refused; 2,000 `é` accepted (4,000 bytes). A lone surrogate is stored as U+FFFD, and the ack carries the stored text.
- **Cleanup of two sandboxes**: sandbox 1's thread held 7 messages from its customer, its admin and the real admin; sandbox 2's held 4 from the same three kinds of sender. After sandbox 1 expired and cleanup ran (`deleted: 1`), sandbox 1 had 0 sandboxes, 0 users, 0 threads and 0 messages. Sandbox 2, the seed sandbox's thread, R's thread (21 messages) and the real admin's user row were untouched.

### One break per CI job the PR touches

| Job | Break (scratch, reverted) | Exit | The line that catches it |
| --- | --- | --- | --- |
| lint | `const unused = 1;` in `chat.gateway.ts` | 1 | `23:7 error 'unused' is assigned a value but never used` |
| typecheck | `iso` returns `number` in `chat.service.ts` | 2 | `chat.service.ts(22,42): error TS2322` |
| build | `chat.module.ts` imports `./chat.gateway-missing.js` | 2 | `chat.module.ts(4,29): error TS2307` |
| api | CHECK `BETWEEN 0 AND 2000` (m05) | 1 | `× rejects a row that breaks chat_messages_body_length` |
| migrate-diff | `@@index([threadId, createdAt])` dropped from `schema.prisma` only | 2 | `[-] Removed index on columns (thread_id, created_at)` |
| planted-runner-selftest | the `p72-lint-module-edge-chat` folder moved aside | 1 | `29/30 passed`, `apps/api/src/modules/chat: no planted lint case` |

### Mutation run: 23 single wrong changes, each alone

Command: `cd apps/api && node ../../scripts/dev-env.mjs vitest run --project int <files>`. One log per change, with its diff and output, in `logs/mutations/`.

| # | Wrong change | Files run | Result |
| --- | --- | --- | --- |
| m01 | rate limit 6 per 10 s | chat | killed |
| m20 | window 10,001 ms | chat | killed |
| m02 | broadcast to `admins:real` only | chat | killed |
| m03 | `senderId` taken from the event | chat | killed |
| m04 | read marker on send set for the other side | chat | killed |
| m05 | CHECK `BETWEEN 0 AND 2000` | schema, chat | killed |
| m06 | CHECK counts bytes (`octet_length`) | schema, chat | **survived** (45/45), S2 |
| m07 | sender FK `NO ACTION` | chat | killed (cleanup test) |
| m08 | admins join no admin room | chat | killed (3 tests) |
| m09 | no `user:` room join | chat | killed |
| m10 | `scopeFor` dropped from the admin list | chat | killed |
| m10b | the same, against the authz matrix alone | authz | survived (2/2): the author's 40th confirmed, the matrix checks statuses only; m10 catches it |
| m11 | `FORBIDDEN` instead of `NOT_FOUND` when the thread exists | chat | killed |
| m12 | no ack on `NOT_FOUND` | chat | killed |
| m13 | `staffReadAt` set by any admin who may read | chat | killed |
| m14 | admins write in their read scope (seed threads) | chat | killed |
| m15 | a seed-sandbox thread's `chat.message` to `admins:real` only | chat | **survived** (13/13), S2 |
| m16 | `unread` when the marker equals the last message | chat | killed |
| m17 | inbox lists threads with no message | chat | **survived** (13/13), S2 |
| m18 | customer messages route not filtered by customer | chat | killed (2 tests) |
| m19 | thread filed under the token's sandbox | chat | killed |
| m21 | `skipDuplicates` dropped (the race) | chat | killed |
| m22 | messages carry an extra `senderId` | chat | **survived** (13/13), S2 |
| m23 | admin thread rows carry an extra `sandboxId` | chat, authz | **survived** (15/15), S2 |

No test reads its expected value from the code under test, except `chat.int.test.ts:150-151`, which compares the deliveries of three sockets with each other. The bodies they hold are checked at `:157-160`, so that is not circular.

### Blockers

None.

### Should fix

**S1. A `chat.send` whose store throws gets no ack.** `apps/api/src/modules/chat/chat.gateway.ts:50` awaits `this.chat.send(…)` without a catch, so a failed insert falls to Nest's `WsExceptionsHandler`. The ack is never called, and the sender gets a separate `exception` event that carries no request id. The contract has no code for it (`packages/contracts/src/chat.ts:55-61`). With the database stopped (`logs/probes/store-throws-db-down.txt`):

```text
ack {"noAck":"operation has timed out"} after ms 8008
exception events [{"status":"error","message":"Internal server error","cause":{"pattern":"chat.send","data":{"body":"QA-DB-DOWN-91c2"}}}]
```

Nothing was stored, and the socket stayed open. A failing insert (a probe-only constraint) gives the same (`store-throws-constraint.txt`). §8 gives `chat.send` an ack, and §6.1 turns an unknown error into `INTERNAL`, not into silence. Here a message is lost and the sender is not told in the contract's terms.

What PR 18's drawer will see: it is typed on `ChatClientToServerEvents` (`chat.ts:69`, `ack: (answer: ChatSendAck) => void`). With `emitWithAck` and no timeout, the message stays "sending" for ever. With a timeout, it can say "not sent", but it cannot tell a refused store (safe to resend) from an ack lost after the commit (a resend stores it twice: `chat.send` has no idempotency key). Matching the `exception` event by body is the only other way.

So 17 should ack `{ok: false, code}`: the ack is this PR's contract, and 18 builds on it. Fix: catch a failed `ChatService.send` in the gateway, log an event name and the error's code without the driver's detail (N2), and ack `{ ok: false, code: 'INTERNAL' }`. Add `'INTERNAL'` to `chatSendAckSchema`. Test it with a store that throws (an override of `ChatService.send`): ack `INTERNAL`, nothing stored, no `chat.message`.

**S2. Four behaviours the PR adds have no test that fails without them** (checklist `tests_added`). Each wrong change below passes every test of the named files (`logs/mutations/`):

- m06, the CHECK counts bytes (`octet_length` for `char_length`, `migration.sql:47`): 45/45 pass. Every body in `schema.int.test.ts:203-210` and `:248-249`, and in `chat.int.test.ts`, is ASCII, so "2,000 characters" (§5.3, the plan's CHECK) is not pinned against bytes. Counted in bytes, 2,000 Vietnamese characters would pass the API's check and fail the insert, which is S1's path. Add: accept 2,000 multibyte characters (`'ệ'.repeat(2000)`) and reject 2,001.
- m15, a seed-sandbox thread's `chat.message` sent to `admins:real` only (`chat.gateway.ts:53`): 13/13 pass. The body says every sandbox admin receives it, "as for orders", but the seed row of the table (`chat.int.test.ts:223`) checks the acks only. My probe shows it works today (the real admin's reply reached both sandbox admins). Add that delivery to the test.
- m17, the inbox lists threads with no message (`lastMessageAt: { not: null }` dropped, `chat.service.ts:78`): 13/13 pass. `GET /chat/thread` creates the thread, so every customer who only opens the drawer would appear in the inbox. Add: a thread opened but never written to is not listed.
- m22 and m23, an extra key in a message (`senderId`) or in an admin thread row (`sandboxId`): 13/13 and 15/15 pass. No chat test parses an answer with its contract (§6.1: "Contract tests parse responses"; on `main` the catalog, demo, orders and stats integration tests do). The contracts are `strictObject`, which PR 18's client will parse with. Today's answers do parse (`logs/probes/contract-parse-live.txt`). Add: parse each HTTP body, ack and `chat.message` in `chat.int.test.ts` with `chatThreadSchema`, `adminChatThreadSchema`, `chatMessageSchema` and `chatSendAckSchema`.

### Notes

**N1. The body's "the body limit counts UTF-16 units, stricter than the CHECK's characters" is wrong.** zod 4.6.7's `.max(MAX_CHAT_BODY)` (`packages/contracts/src/chat.ts:49`) counts code points. 2,000 astral characters (4,000 UTF-16 units) are accepted and stored with `char_length` 2,000, and 2,001 are refused (`logs/probes/bodies.txt`, `zod-length-units.txt`). The API's limit and the CHECK count the same unit, so the CHECK cannot refuse a body the API accepted. Correct the sentence under `## Tradeoffs`.

**N2. A failed insert logs the message body.** The path in S1 logs the Prisma error whole, and for a row rule Postgres's detail is `Failing row contains (…, <body>, …)`. With the probe constraint, the API log held the body (`store-throws-constraint.txt`), and §6.1 says message bodies are never logged. No valid input reaches it today, because the only row rule on `chat_messages` is the CHECK, which the API mirrors (N1). S1's catch should log without the driver's detail. `chat.gateway.ts:50`.

**N3. CodeRabbit did not review this head**: its check is "skipping", and `@coderabbitai review` got no review. Its pre-merge check "Technical Debt Is Declared" warned that `realtime.gateway.int.test.ts:302` narrows the completeness test: the realtime matrix now covers `RealtimeGateway`'s events only. That is valid, but not a defect. The policy test now spans every gateway's events, which is stronger than `main`. `chat.send`'s rows are in `chat.int.test.ts:176-282`, with `expect(handled).toEqual([CHAT_SEND])` at `:180`. A future gateway would need a policy row but no matrix row; one sentence in the body names that.

**N4. Ids are UUID v4.** `chat.service.ts:123` and `:158` use `randomUUID()`, where §5.1 says UUID v7 (`catalog-admin.service.ts` uses `randomUUIDv7`). Messages are ordered by `(createdAt, id)`, so with v4 two messages stored in one millisecond come back in random order.

**N5. The inbox pages by a moving key.** `GET /admin/chat/threads` orders by `lastMessageAt` and continues after `cursor` = a thread id (`chat.service.ts:25-28`, `:77-82`). If the cursor's thread receives a message between two pages, it moves to the top, and the next page starts after it there, repeating the first page. This is for PR 18's "load more": refetch from the top on `chat.message`, or page by `(lastMessageAt, id)` values.

### The author's departures, judged one by one

1. **"B cannot read A's thread over HTTP (404)" is a 403.** Accepted. No customer route names a thread: `GET /chat/thread(/messages)` always answers the caller's own, and the admin routes refuse every customer with 403 before any lookup. B gets the same 403 for A's thread as for an id that does not exist, so it tells B nothing. Over the socket B gets `NOT_FOUND`, the same as for an unknown thread. The plan's 404 cannot apply as worded, and the rule behind it holds.
2. **`chat.send` carries `threadId`, and `chat`'s gateway emits `chat.message` itself.** Accepted. An admin answers many threads and must name one. §6.6 lets `chat` call `realtime`, and the gateway sits on the same `/rt` namespace that `RealtimeGateway` authenticates. Both are written down in `docs/architecture.md:265-267`.
3. **No ack when the store throws.** That is S1: 17 should ack `{ok: false, code: 'INTERNAL'}`.
4. **A seed-sandbox thread is visible to every sandbox admin.** That is §6.5 ("For a sandbox admin it returns rows whose `sandboxId` is their own sandbox or the fixed seed sandbox … Orders, chat threads and statistics all go through `scopeFor`"), it is how orders work (`order-watch-scope.ts:12-16`), and §8 sends `chat.message` to "the admins in scope". It exposes no visitor's chat to another visitor:
   - A thread's `sandboxId` comes from the customer's user row (`chat.service.ts:150-161`), so a visitor's thread is always in the visitor's own sandbox.
   - The six seed customers have random passwords (`apps/api/prisma/seed/orders.ts:183`), so no one signs in as one.
   - A sandbox admin cannot write to a seed thread (`NOT_FOUND`), and the seed creates no thread.

   With a seed thread inserted by hand, the real admin's reply reached the real admin and both sandbox admins, and both listed it.
5. **"The body limit counts UTF-16 units."** Not so (N1).
6. **The race on opening a thread, fixed with `INSERT … ON CONFLICT DO NOTHING`.** Holds: `createMany({ skipDuplicates: true })` and a read (`chat.service.ts:157-161`). My concurrent opens gave one thread per customer, and m21 is killed.
7. **1,148 changed lines without the migration, 548 over 600.** The figures match (`git diff --stat`: 1,162 + 33 = 1,195, less the migration's 47; `chat.int.test.ts` is 513). The plan's 600 is a target, and the body explains it under `## Tradeoffs`.
8. **Some test runs started at a 1-minute load of 7 to 8.** Not in the saved logs. In `clean-clone-8fefee5.md` and `clean-clone-e1e5887.md`, the 1-minute load at each step's start is 4.77 to 5.96. The 7.0 to 7.65 figures there are 5- and 15-minute averages.

### Fixed checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | `plan-scope` exit 0: 19 paths, 15 in 17's "May touch" (the planted `defect.patch` among them) and 4 named under `## Scope` with the coordinator's leave. `packages/contracts/src/index.ts` adds only the chat export block (`:65-83`) |
| `tests_added` | fail | S2: m06, m15, m17, m22 and m23 survive |
| `failing_first` | pass | the author's `mutations.md` (build log): 40 wrong changes; every one of the 13 chat tests, the new schema rows, the realtime test and the authz rows red at least once. The 40th (authz alone) is confirmed by m10b. CI on `a36423f` failed `api` on the race test, which `8fefee5` fixes |
| `no_comments` | pass | `migration.sql`: 9 Prisma headers, identical to a fresh `prisma migrate diff --script`; the CHECK line has no comment; `schema.prisma` adds none. Every other added comment is a doc comment on exported API (`chat.ts:7, :19, :32, :39-42, :54`; `chat.gateway.ts:24-27`; `chat.service.ts:112`; `realtime.gateway.ts:67`, and `:75` moved; `socket-events.ts:12-13` reworded), on the keep list as in #62, #68 and #75 |
| `no_secrets` | pass | gitleaks over the 8 commits: no leaks; no tracked env file. No address, port, private link or machine path in the 8 commits, the body or the author's comment (`localhost:5173` at `chat.int.test.ts:37` is the public default origin that `main`'s config and tests use). The author's 34 files under `qa-logs` `pr/77/` mask the host, port, `Datasource` line and scratch paths (`live.sh:15-18` hold only `localhost:$api`) |
| `live_scenario` | pass | 8 of 8 rows, from `npm run db:reset`, with my own clients |

The PR body has 40 lines and the six headings in order, and its figures match (855, 294, 19, 90/90, 30/30, 1,148, 548, 513). The merge with `main` is the head itself, so the tree I tested is the tree that would land. No dependency changes.

### Not verified

- The exact +9,999 / +10,000 ms edges live: my live run is ±100 ms. They are pinned by the PR's manual-clock test and by m20.
- The disconnect at token expiry, live: 15 minutes, not waited for. Read in `realtime.gateway.ts:112-117`, which is unchanged from `main` (PR 13).
- What PR 18's drawer will do: it does not exist yet. S1 reasons from the contract's types and from socket.io-client 4.8.4's behaviour with and without a timeout.
- A CodeRabbit review of this head: none was posted (N3).
- The `prod` seed profile: I read the seed customers' random passwords in `seed/orders.ts:183` and checked them in the `dev` seed only.

```json
{
  "verdict": "pass with conditions",
  "commit": "8fefee57a05ec2513bb9673e88cd2fd18a54a8e1",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "chat.send gets no ack when its store throws; the sender is left to a timeout and an uncorrelated exception event",
      "evidence": [
        { "file": "apps/api/src/modules/chat/chat.gateway.ts", "line": 50 },
        { "file": "packages/contracts/src/chat.ts", "line": 59 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/f35e2dec852e68cc9207880e3e000cf0b1384e32/pr/77/8fefee5/review-20261219T220444Z/logs/probes/store-throws-db-down.txt"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Four behaviours have no test that fails without them: the CHECK in characters, the seed thread's delivery, the inbox's empty threads, the answers' contracts (m06, m15, m17, m22, m23 survive)",
      "evidence": [
        { "file": "apps/api/src/modules/prisma/schema.int.test.ts", "line": 209 },
        { "file": "apps/api/src/modules/chat/chat.int.test.ts", "line": 223 },
        { "file": "apps/api/src/modules/chat/chat.service.ts", "line": 78 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/f35e2dec852e68cc9207880e3e000cf0b1384e32/pr/77/8fefee5/review-20261219T220444Z/logs/mutations/run.out"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The body's 'limit counts UTF-16 units' is wrong: zod counts code points, as the CHECK does",
      "evidence": [{ "file": "packages/contracts/src/chat.ts", "line": 49 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A failed insert logs the message body through Postgres's failing-row detail; not reachable with valid input today",
      "evidence": [{ "file": "apps/api/src/modules/chat/chat.gateway.ts", "line": 50 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit gave no review; its pre-merge warning on the narrowed realtime matrix is valid and not a defect",
      "evidence": [{ "file": "apps/api/src/modules/realtime/realtime.gateway.int.test.ts", "line": 302 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Chat ids are UUID v4 where design 5.1 says v7",
      "evidence": [{ "file": "apps/api/src/modules/chat/chat.service.ts", "line": 123 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The inbox's cursor is a thread whose sort key moves when it gets a message",
      "evidence": [{ "file": "apps/api/src/modules/chat/chat.service.ts", "line": 27 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exit 0; 15 paths in the section, 4 named under Scope with the coordinator's leave; contracts index adds only the chat block" },
    "tests_added": { "result": "fail", "reason": "S2: m06, m15, m17, m22 and m23 survive" },
    "failing_first": { "result": "pass", "reason": "the author's mutations.md turns every new test red at least once; the 40th (authz alone) confirmed by m10b" },
    "no_comments": { "result": "pass", "reason": "migration comments are Prisma's 9 headers, identical to fresh output; other added comments are doc comments on exported API" },
    "no_secrets": { "result": "pass", "reason": "gitleaks: no leaks in 8 commits; no env file; no address, port or path in commits, body, comment or the author's saved logs" },
    "live_scenario": { "result": "pass", "reason": "8 of 8 rows from npm run db:reset with the reviewer's own socket clients" }
  }
}
```

Verdict: pass with conditions

