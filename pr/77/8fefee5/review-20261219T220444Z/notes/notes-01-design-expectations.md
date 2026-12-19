# PR 77 review — design expectations (written before reading code)

Head 8fefee57a05ec2513bb9673e88cd2fd18a54a8e1, main c99d447bde923b8cee8a4598f0564eb50cc0f60c.

## Plan PR 17 (docs/v2-plan.md:573-596)
- May touch: apps/api/src/modules/chat/**, apps/api/src/modules/realtime/** (chat events), Prisma schema + new migration,
  packages/contracts/src/chat.ts, apps/api/test/**, evals/planted/cases/p72-lint-module-edge-chat/{case.json,defect.patch}
  (+ sibling tests of listed files; package-lock only with a listed package.json)
- Migration: Prisma headers unedited (+ /* Warnings */ if any); hand-written CHECK block with no comment line; no copy of init's `-- Row rules`.
- Models copied from docs/v2-schema.prisma:286-318 without `//` comments (also User.chatThread/chatMessages :81-82, Sandbox.chatThreads :118).
- Planted p72-lint-module-edge-chat: tier pr, job lint, patch adds an import under chat/ refused by poke/module-boundaries;
  catches `Module "chat" may not import module "<m>"`; CAUGHT.
- Verification unit: spoofed senderId ignored; B cannot read A's thread HTTP (404) or socket; sandbox 2 admin can't see sandbox 1 threads;
  6th message in 10 s rejected; cleanup with customer+guest admin+real admin messages leaves no rows.
- Live: db:reset; demo + admin session; two socket clients; customer sends "Is the salmon fresh today?"; admin GET /admin/chat/threads lists unread;
  admin socket gets it within 2 s; admin reply reaches customer; expires_at -20 min; cleanup; thread+messages gone.

## Design
- §5.2: ChatThread→User Cascade; ChatThread→Sandbox Cascade; ChatMessage→User(sender) Cascade (must); ChatMessage→ChatThread Cascade (schema :313).
- ChatThread: id uuid, customerId @unique, sandboxId?, lastMessageAt?, customerReadAt?, staffReadAt?, createdAt, updatedAt; @@index([sandboxId,lastMessageAt]).
- ChatMessage: id uuid, threadId, senderId, body String, createdAt; @@index([threadId, createdAt]).
- §5.3 CHECK: chat_messages body length between 1 and 2,000 characters → CHECK (char_length(body) BETWEEN 1 AND 2000).
- §5.3 service rule: ChatThread.sandboxId = customer's sandboxId, enforced in ChatService.openThread.
- §6.1: unknown keys rejected (HTTP boundary); cursor pagination ≤50; message bodies never logged; errors never swallowed; writes 60/min/user.
- §6.3: every route exactly one policy; not-owned resource → 404; admin queries via scopeFor; authz matrix 6 callers (main: 8).
- §6.4: GET /chat/thread · /chat/thread/messages authenticated; GET /admin/chat/threads · /admin/chat/threads/:id/messages admin.
- §6.5: scopeFor: real admin all; sandbox admin read own + seed sandbox; write own only. "Orders, chat threads and statistics all go through scopeFor".
  Cleanup deletes sandboxes expired >15 min ago; cascade removes users, orders and chat.
- §6.6: chat may call realtime, demo; bus events order.status_changed, chat.message_created.
- §7.3: Support inbox: threads by last message, with unread markers.
- §8: rooms user:{id}, admins:{sandboxId|real}; chat.message → thread's customer and the admins in scope; chat.send {body} ack;
  validated with contract schema; 5 per 10 s; stored before emitted; sender is socket's verified user. Socket only notifies.
  Server disconnects a socket when its token expires.
