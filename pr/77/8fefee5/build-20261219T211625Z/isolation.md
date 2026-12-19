# Who may read and write which chat thread (PR 17)

From `apps/api/src/modules/chat/chat.int.test.ts` (socket and HTTP) and the authorization matrix (`apps/api/test/chat/matrix-rows.ts`, run by `apps/api/test/authz/authz-matrix.int.test.ts` for all 8 callers). A is a real customer; "sandbox 1" is a demo sandbox with its own customer and admin; "seed" is the fixed seed sandbox that every sandbox admin reads (design §6.5).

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

Validation, for every signed-in caller: an empty, blank, 2,001-character or NUL-containing body, a malformed `threadId` and a non-object payload are `VALIDATION_FAILED`; a 2,000-character body is stored; a body is trimmed. The sandbox customers of the matrix (sandbox 1 and 2) get the customer columns' answers.

Rate limit: 5 accepted in 10 s for one user across two sockets, the 6th `RATE_LIMITED` (not stored, not emitted), still refused at +9,999 ms, accepted at +10,000 ms; another user is not limited meanwhile.
