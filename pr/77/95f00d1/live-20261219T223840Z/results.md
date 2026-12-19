# PR 17 live scenario: results

Branch head 95f00d1 (QA fixes for review 6426703580), this checkout's own database and ports (masked in every file). Steps: `live.sh`, clients: `live.mjs`.

| Pass condition (plan PR 17, Live) | Expected | Actual (log) | Result |
| --- | --- | --- | --- |
| `npm run db:reset` | exit 0 | exit=0, 3 migrations applied, `20261219195646_chat` among them (01-reset) | pass |
| Demo started, admin session opened | 201, 204, admin token | 201 CUSTOMER; 204; 200 ADMIN of the same sandbox (03) | pass |
| Customer sends "Is the salmon fresh today?" | ack ok | `{"ok":true,...,"fromStaff":false}` (03) | pass |
| Admin's `GET /admin/chat/threads` lists the thread as unread | `unread: true` | 200, one thread, `"unread":true` (03) | pass |
| Admin client receives the message within 2 s | < 2000 ms | 78 ms (03) | pass |
| Admin's reply reaches the customer client | received | received, `fromStaff: true`, 17 ms (03) | pass |
| Sandbox's `expires_at` set to 20 minutes ago, cleanup run | 1 row updated, 1 sandbox deleted | `UPDATE 1` (05); `"deleted":1` (06) | pass |
| Thread and messages gone | 0 threads, 0 messages | before: 1 sandbox, 2 users, 1 thread, 2 messages (04); after: 0, 0, 0, 0 (07) | pass |

Overall: pass.
