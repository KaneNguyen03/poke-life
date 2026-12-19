# Wrong changes and the tests they turn red

Each row: one change the rule forbids, applied alone to the committed tree, the named test file run with `-t` on the tests it is for, then `git checkout`. Runner: `mutate.py` beside this file.

| Wrong change | Test file | Exit | Tests | Failing test |
| --- | --- | --- | --- | --- |
| `broadcast-to-everyone` | `src/modules/chat/chat.int.test.ts` | 1 | 2 failed / 10 skipped (12) | delivers a real customer’s message to the real admin and to no sandbox admin; delivers a sandbox customer’s message within 2 s to the customer, the sandbox’s admin and the real admin, and the reply to the customer; a third client gets nothing |
| `no-sandbox-admin-room` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | delivers a sandbox customer’s message within 2 s to the customer, the sandbox’s admin and the real admin, and the reply to the customer; a third client gets nothing |
| `customer-writes-any-thread` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `admin-write-unscoped` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `body-max-1999` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | accepts a body of exactly 2,000 characters and trims the spaces around it |
| `body-max-2001` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `body-not-trimmed` | `src/modules/chat/chat.int.test.ts` | 1 | 2 failed / 10 skipped (12) | accepts a body of exactly 2,000 characters and trims the spaces around it; answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `sender-from-payload` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | ignores a spoofed senderId: the sender is the socket’s user |
| `limit-6` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | refuses the 6th message in 10 s per user, across the user’s sockets, stores and sends none of it, and accepts again 10 s after the first |
| `limit-4` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | refuses the 6th message in 10 s per user, across the user’s sockets, stores and sends none of it, and accepts again 10 s after the first |
| `window-9999` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | refuses the 6th message in 10 s per user, across the user’s sockets, stores and sends none of it, and accepts again 10 s after the first |
| `window-10001` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | refuses the 6th message in 10 s per user, across the user’s sockets, stores and sends none of it, and accepts again 10 s after the first |
| `limit-per-socket` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | refuses the 6th message in 10 s per user, across the user’s sockets, stores and sends none of it, and accepts again 10 s after the first |
| `own-messages-unscoped` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | gives each customer their own thread and messages only, refuses admins the customer routes with 403 and anonymous callers with 401 |
| `admins-on-customer-routes` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | gives each customer their own thread and messages only, refuses admins the customer routes with 403 and anonymous callers with 401 |
| `admins-on-customer-routes-matrix` | `test/authz/authz-matrix.int.test.ts` | 1 | 1 failed / 1 skipped (2) | every route answers every caller as its policy says |
| `admin-list-unscoped` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | shows the real admin every thread, a sandbox admin only its own sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 |
| `admin-list-unscoped-matrix` | `test/authz/authz-matrix.int.test.ts` | 0 | 1 passed / 1 skipped (2) | (none) |
| `admin-messages-unscoped` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | shows the real admin every thread, a sandbox admin only its own sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 |
| `admin-messages-unscoped-matrix` | `test/authz/authz-matrix.int.test.ts` | 1 | 1 failed / 1 skipped (2) | every route answers every caller as its policy says |
| `staff-send-not-read` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | marks a thread unread for the side that has not read the latest message, and read once that side reads the messages |
| `customer-send-not-read` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | marks a thread unread for the side that has not read the latest message, and read once that side reads the messages |
| `staff-reading-not-marked` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | marks a thread unread for the side that has not read the latest message, and read once that side reads the messages |
| `customer-reading-not-marked` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | marks a thread unread for the side that has not read the latest message, and read once that side reads the messages |
| `oldest-first` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | lists messages newest first, at most limit a page, and continues after the cursor |
| `thread-sandbox-not-from-row` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | files the thread under the user row’s sandbox even when the token names none |
| `sender-fk-no-action` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 11 skipped (12) | cleanup of a sandbox whose customer, guest admin and the real admin have all sent messages succeeds and leaves no rows behind |
| `check-upper-2001` | `src/modules/prisma/schema.int.test.ts` | 1 | 1 failed / 1 passed / 30 skipped (32) | rejects a row that breaks chat_messages_body_length |
| `check-lower-2` | `src/modules/prisma/schema.int.test.ts` | 1 | 1 failed / 31 skipped (32) | accepts the valid rows the rejection cases start from |
| `check-dropped` | `src/modules/prisma/schema.int.test.ts` | 1 | 3 failed / 29 skipped (32) | rejects a row that breaks chat_messages_body_length; the migrated database has exactly the CHECKs the design names |
| `unlisted-gateway-event` | `src/modules/realtime/realtime.gateway.int.test.ts` | 1 | 1 failed / 12 skipped (13) | lists every event a gateway of the app handles in SOCKET_EVENT_POLICIES, and nothing they lack |
| `admin-write-read-scope` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `staff-marker-read-scope` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | shows the real admin every thread, a sandbox admin its own sandbox’s and the seed sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 |
| `admin-messages-write-scope` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | shows the real admin every thread, a sandbox admin its own sandbox’s and the seed sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 |
| `admin-messages-write-scope-matrix` | `test/authz/authz-matrix.int.test.ts` | 1 | 1 failed / 1 skipped (2) | every route answers every caller as its policy says |
| `admin-list-write-scope` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | shows the real admin every thread, a sandbox admin its own sandbox’s and the seed sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 |
| `nul-allowed` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `chat-gateway-extra-event` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | answers chat.send for every caller and thread as its row says, stores exactly the accepted messages, and refuses a socket without a token |
| `racy-open` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | opens one thread for a customer whose first calls arrive together |
| `duplicates-not-skipped` | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 12 skipped (13) | opens one thread for a customer whose first calls arrive together |

39 of 40 red. The green one, `admin-list-unscoped-matrix`, is the same change as `admin-list-unscoped` run against the authz matrix, which checks status codes only; `chat.int.test.ts` turns red on it.

Trees: the first 31 rows ran on `e1e5887`, `admin-write-read-scope` to `racy-open` on `a36423f`, `duplicates-not-skipped` on `8fefee5`. `racy-open` replaced the then-current upsert with a find then a create; CI then showed the upsert itself raced too (run 50538682152, job `api`), which `8fefee5` fixes.
