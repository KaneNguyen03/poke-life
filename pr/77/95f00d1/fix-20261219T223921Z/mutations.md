# QA round for review 6426703580: wrong changes and the tests that kill them

Each row: one change, applied alone to the committed tree (`d5d74fa`), the named test file run (with `-t` on the named tests where there is a filter), then `git checkout`. Runner: `mutate.py`.

| Wrong change | For | Test file | Exit | Tests | Failing tests | First error |
| --- | --- | --- | --- | --- | --- | --- |
| `m06-check-counts-bytes` | S2 | `src/modules/prisma/schema.int.test.ts` | 1 | 1 failed / 3 passed / 29 skipped (33) | accepts the valid rows the rejection cases start from | AssertionError: promise rejected "PrismaClientKnownRequestError{ …(7) }" instead of resolving |
| `m15-seed-thread-to-real-admin-only` | S2 | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 16 skipped (17) | delivers a seed-sandbox customer’s message to the real admin and to every sandbox admin, whose read scope covers it, and to no other customer | AssertionError: expected [ 1, +0, +0 ] to deeply equal [ 1, 1, 1 ] |
| `m17-inbox-lists-empty-threads` | S2 | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 16 skipped (17) | shows the real admin every thread, a sandbox admin its own sandbox’s and the seed sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 | AssertionError: expected [ …(2) ] to deeply equal [ Array(1) ] |
| `m22-message-carries-senderId` | S2 | `src/modules/chat/chat.int.test.ts` | 1 | 14 failed / 3 passed (17) | 14 tests (every test that reads a message) | ZodError: [ |
| `m23-admin-thread-carries-sandboxId` | S2 | `src/modules/chat/chat.int.test.ts` | 1 | 3 failed / 14 passed (17) | marks a thread unread for the side that has not read the latest message, and read once that side reads the messages; pages the inbox after the last row’s lastMessageAt and id, so a thread that moves to the top between pages is not shown twice; shows the real admin every thread, a sandbox admin its own sandbox’s and the seed sandbox’s, and answers another sandbox’s or a real customer’s thread with 404 | ZodError: [ |
| `s1-store-failure-uncaught` | S1 | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 16 skipped (17) | acks INTERNAL when the store fails, stores and sends nothing, and logs no part of the message | Error: operation has timed out |
| `n2-logs-driver-message` | N2 | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 16 skipped (17) | acks INTERNAL when the store fails, stores and sends nothing, and logs no part of the message | AssertionError: expected [ [ …(2) ] ] to deeply equal [ Array(1) ] |
| `n4-message-id-v4` | N4 | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 16 skipped (17) | lists messages stored in one millisecond in the order they were sent | AssertionError: expected [ 'second', 'fifth', 'first', …(2) ] to deeply equal [ 'fifth', 'fourth', 'third', …(2) ] |
| `n4-v7-without-ascending-loop` | N4 | `src/modules/chat/chat.int.test.ts` | 0 | 1 passed / 16 skipped (17) | (none) |  |
| `n5-cursor-by-thread-id` | N5 | `src/modules/chat/chat.int.test.ts` | 1 | 1 failed / 16 skipped (17) | pages the inbox after the last row’s lastMessageAt and id, so a thread that moves to the top between pages is not shown twice | AssertionError: expected [ Array(1) ] to deeply equal [ Array(1) ] |

`n4-v7-without-ascending-loop` survives `chat.int.test.ts` (socket sends land in different milliseconds), so `95f00d1` moves the loop into `ascendingIds()` with a unit test. Against that test, on `95f00d1`:

```
× gives UUID v7 ids that ascend even when many fall in one millisecond 144ms
AssertionError: expected [ …(1000) ] to deeply equal [ …(1000) ]
      Tests  1 failed (1)
exit=1
```
