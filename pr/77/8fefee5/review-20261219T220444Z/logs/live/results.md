# Live scenario, plan PR 17, reviewer's run on 8fefee5

Own socket clients (`probe.mjs live`, socket.io-client 4.8.4), own scratch clone, own database.

| Pass condition (plan PR 17, Live) | Expected | Actual (log) | Result |
| --- | --- | --- | --- |
| `npm run db:reset` | exit 0 | exit=0; `20261219195646_chat` applied from an empty schema (01-reset) | pass |
| Start a demo and its admin session | 201; admin session | 201; admin-session 204; refresh 200 role ADMIN (03) | pass |
| Customer sends "Is the salmon fresh today?" | ack ok | `{"ok":true,...,"fromStaff":false,"body":"Is the salmon fresh today?"}` (03) | pass |
| Admin's `GET /admin/chat/threads` lists the thread as unread | `unread: true` | 200, one thread, `"unread":true` (03) | pass |
| Admin client receives the message within 2 s | < 2,000 ms | 115 ms (03) | pass |
| Admin's reply reaches the customer client | received | received, `fromStaff: true`, 50 ms (03) | pass |
| Sandbox's `expires_at` set 20 minutes ago, cleanup run | UPDATE 1; deleted 1 | `UPDATE 1` (05); `"deleted":1` (06) | pass |
| Its thread and messages are gone | 0 and 0 | before 1 sandbox, 2 users, 1 thread, 2 messages (04); after 0, 0, 0, 0; by thread id 0 and 0 (07) | pass |

Overall: pass.
