import json
import re
import subprocess
import sys

ROOT = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:]

GW = 'apps/api/src/modules/chat/chat.gateway.ts'
SVC = 'apps/api/src/modules/chat/chat.service.ts'
CON = 'packages/contracts/src/chat.ts'
MIG = 'apps/api/prisma/migrations/20261219195646_chat/migration.sql'
CHAT_TEST = 'src/modules/chat/chat.int.test.ts'
SCHEMA_TEST = 'src/modules/prisma/schema.int.test.ts'
AUTHZ_TEST = 'test/authz/authz-matrix.int.test.ts'
RT_TEST = 'src/modules/realtime/realtime.gateway.int.test.ts'

M = [
    ('broadcast-to-everyone', [(GW, ".to([userRoom(customerId), ...scopes.map(adminRoom)])\n      ", '')],
     CHAT_TEST, ['delivers a sandbox customer', 'delivers a real customer']),
    ('no-sandbox-admin-room', [(GW, 'const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];',
                                'const scopes = [REAL_SCOPE];')],
     CHAT_TEST, ['delivers a sandbox customer']),
    ('customer-writes-any-thread', [(SVC, 'return threadId === undefined || threadId === thread.id ? thread : null;',
                                     'return thread;')],
     CHAT_TEST, ['answers chat.send for every caller']),
    ('admin-write-unscoped', [(SVC, "if (threadId === undefined) return null;\n    return this.prisma.chatThread.findFirst({\n      where: { id: threadId, ...scopeFor(actor, 'write') },",
                               "if (threadId === undefined) return null;\n    return this.prisma.chatThread.findFirst({\n      where: { id: threadId },")],
     CHAT_TEST, ['answers chat.send for every caller']),
    ('body-max-1999', [(CON, 'export const MAX_CHAT_BODY = 2000;', 'export const MAX_CHAT_BODY = 1999;')],
     CHAT_TEST, ['accepts a body of exactly 2,000']),
    ('body-max-2001', [(CON, 'export const MAX_CHAT_BODY = 2000;', 'export const MAX_CHAT_BODY = 2001;')],
     CHAT_TEST, ['answers chat.send for every caller']),
    ('body-not-trimmed', [(CON, 'body: z.string().trim().min(1)', 'body: z.string().min(1)')],
     CHAT_TEST, ['accepts a body of exactly 2,000', 'answers chat.send for every caller']),
    ('sender-from-payload', [(CON, '  threadId: z.uuid().optional(),\n  body:', '  threadId: z.uuid().optional(),\n  senderId: z.uuid().optional(),\n  body:'),
                             (SVC, 'async send(actor: Actor, { threadId, body }: ChatSend)', 'async send(actor: Actor, { threadId, body, senderId }: ChatSend)'),
                             (SVC, 'senderId: actor.userId,', 'senderId: senderId ?? actor.userId,')],
     CHAT_TEST, ['ignores a spoofed senderId']),
    ('limit-6', [(GW, '{ limit: 5, windowMs: 10_000 }', '{ limit: 6, windowMs: 10_000 }')],
     CHAT_TEST, ['refuses the 6th message']),
    ('limit-4', [(GW, '{ limit: 5, windowMs: 10_000 }', '{ limit: 4, windowMs: 10_000 }')],
     CHAT_TEST, ['refuses the 6th message']),
    ('window-9999', [(GW, '{ limit: 5, windowMs: 10_000 }', '{ limit: 5, windowMs: 9_999 }')],
     CHAT_TEST, ['refuses the 6th message']),
    ('window-10001', [(GW, '{ limit: 5, windowMs: 10_000 }', '{ limit: 5, windowMs: 10_001 }')],
     CHAT_TEST, ['refuses the 6th message']),
    ('limit-per-socket', [(GW, 'this.limiter.hit(actor.userId,', 'this.limiter.hit(socket.id,')],
     CHAT_TEST, ['refuses the 6th message']),
    ('own-messages-unscoped', [(SVC, 'where: { thread: { customerId } },', 'where: {},')],
     CHAT_TEST, ['gives each customer their own thread']),
    ('admins-on-customer-routes', [(SVC, "if (actor.role !== 'CUSTOMER')", 'if (actor.role === undefined)')],
     CHAT_TEST, ['gives each customer their own thread']),
    ('admins-on-customer-routes-matrix', [(SVC, "if (actor.role !== 'CUSTOMER')", 'if (actor.role === undefined)')],
     AUTHZ_TEST, ['every route answers every caller']),
    ('admin-list-unscoped', [(SVC, "where: { ...scopeFor(actor, 'read'), lastMessageAt: { not: null } },",
                              'where: { lastMessageAt: { not: null } },')],
     CHAT_TEST, ['shows the real admin every thread']),
    ('admin-list-unscoped-matrix', [(SVC, "where: { ...scopeFor(actor, 'read'), lastMessageAt: { not: null } },",
                                     'where: { lastMessageAt: { not: null } },')],
     AUTHZ_TEST, ['every route answers every caller']),
    ('admin-messages-unscoped', [(SVC, "where: { id: threadId, ...scopeFor(actor, 'read') },", 'where: { id: threadId },')],
     CHAT_TEST, ['shows the real admin every thread']),
    ('admin-messages-unscoped-matrix', [(SVC, "where: { id: threadId, ...scopeFor(actor, 'read') },", 'where: { id: threadId },')],
     AUTHZ_TEST, ['every route answers every caller']),
    ('staff-send-not-read', [(SVC, '...(fromStaff ? { staffReadAt: at } : { customerReadAt: at })',
                              '...(fromStaff ? {} : { customerReadAt: at })')],
     CHAT_TEST, ['marks a thread unread']),
    ('customer-send-not-read', [(SVC, '...(fromStaff ? { staffReadAt: at } : { customerReadAt: at })',
                                 '...(fromStaff ? { staffReadAt: at } : {})')],
     CHAT_TEST, ['marks a thread unread']),
    ('staff-reading-not-marked', [(SVC, 'data: { staffReadAt: this.clock.now() },', 'data: {},')],
     CHAT_TEST, ['marks a thread unread']),
    ('customer-reading-not-marked', [(SVC, 'data: { customerReadAt: this.clock.now() },', 'data: {},')],
     CHAT_TEST, ['marks a thread unread']),
    ('oldest-first', [(SVC, "orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],\n      ...page(query),\n    });\n    return messages.map((message) => messageView(message, customerId));",
                       "orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],\n      ...page(query),\n    });\n    return messages.map((message) => messageView(message, customerId));")],
     CHAT_TEST, ['lists messages newest first']),
    ('thread-sandbox-not-from-row', [(SVC, 'create: { id: randomUUID(), customerId, sandboxId },',
                                      'create: { id: randomUUID(), customerId, sandboxId: null },')],
     CHAT_TEST, ['files the thread under the user row']),
    ('sender-fk-no-action', [(MIG, 'FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE',
                              'FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE NO ACTION')],
     CHAT_TEST, ['cleanup of a sandbox whose customer']),
    ('check-upper-2001', [(MIG, 'BETWEEN 1 AND 2000', 'BETWEEN 1 AND 2001')],
     SCHEMA_TEST, ['chat_messages_body_length']),
    ('check-lower-2', [(MIG, 'BETWEEN 1 AND 2000', 'BETWEEN 2 AND 2000')],
     SCHEMA_TEST, ['accepts the valid rows']),
    ('check-dropped', [(MIG, '\nALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_body_length" CHECK (char_length("body") BETWEEN 1 AND 2000);\n', '\n')],
     SCHEMA_TEST, ['exactly the CHECKs', 'chat_messages_body_length']),
    ('unlisted-gateway-event', [(GW, "    return { ok: true, message: sent.message };\n  }\n",
                                 "    return { ok: true, message: sent.message };\n  }\n\n  @SubscribeMessage('chat.typing')\n  typing(): boolean {\n    return true;\n  }\n")],
     RT_TEST, ['lists every event a gateway']),
]

M += [
    ('admin-write-read-scope', [(SVC, "if (threadId === undefined) return null;\n    return this.prisma.chatThread.findFirst({\n      where: { id: threadId, ...scopeFor(actor, 'write') },",
                                 "if (threadId === undefined) return null;\n    return this.prisma.chatThread.findFirst({\n      where: { id: threadId, ...scopeFor(actor, 'read') },")],
     CHAT_TEST, ['answers chat.send for every caller']),
    ('staff-marker-read-scope', [(SVC, "where: { id: threadId, ...scopeFor(actor, 'write') },\n      data: { staffReadAt",
                                  "where: { id: threadId, ...scopeFor(actor, 'read') },\n      data: { staffReadAt")],
     CHAT_TEST, ['shows the real admin every thread']),
    ('admin-messages-write-scope', [(SVC, "where: { id: threadId, ...scopeFor(actor, 'read') },", "where: { id: threadId, ...scopeFor(actor, 'write') },")],
     CHAT_TEST, ['shows the real admin every thread']),
    ('admin-messages-write-scope-matrix', [(SVC, "where: { id: threadId, ...scopeFor(actor, 'read') },", "where: { id: threadId, ...scopeFor(actor, 'write') },")],
     AUTHZ_TEST, ['every route answers every caller']),
    ('admin-list-write-scope', [(SVC, "where: { ...scopeFor(actor, 'read'), lastMessageAt: { not: null } },",
                                 "where: { ...scopeFor(actor, 'write'), lastMessageAt: { not: null } },")],
     CHAT_TEST, ['shows the real admin every thread']),
    ('nul-allowed', [(CON, "\n    .refine((value) => !value.includes('\\u0000'), 'Text cannot contain a NUL character.'),", '')],
     CHAT_TEST, ['answers chat.send for every caller']),
    ('chat-gateway-extra-event', [(GW, "    return { ok: true, message: sent.message };\n  }\n",
                                   "    return { ok: true, message: sent.message };\n  }\n\n  @SubscribeMessage('chat.read')\n  read(): boolean {\n    return true;\n  }\n")],
     CHAT_TEST, ['answers chat.send for every caller']),
    ('racy-open', [(SVC, "    return this.prisma.chatThread.upsert({\n      where: { customerId },\n      create: { id: randomUUID(), customerId, sandboxId },\n      update: {},\n    });",
                    "    return (\n      (await this.prisma.chatThread.findUnique({ where: { customerId } })) ??\n      this.prisma.chatThread.create({ data: { id: randomUUID(), customerId, sandboxId } })\n    );")],
     CHAT_TEST, ['opens one thread']),
]

M += [
    ('duplicates-not-skipped', [(SVC, "      data: { id: randomUUID(), customerId, sandboxId },\n      skipDuplicates: true,\n", "      data: { id: randomUUID(), customerId, sandboxId },\n")],
     CHAT_TEST, ['opens one thread']),
]

results = []
for name, edits, test, filters in M:
    if ONLY and name not in ONLY:
        continue
    files = sorted({f for f, _, _ in edits})
    for f, old, new in edits:
        path = f'{ROOT}/{f}'
        text = open(path).read()
        if text.count(old) != 1:
            raise SystemExit(f'{name}: {f} has {text.count(old)} matches')
        open(path, 'w').write(text.replace(old, new, 1))
    pattern = '|'.join(re.escape(x) for x in filters)
    cmd = ['node', '../../scripts/dev-env.mjs', 'npx', '--no-install', 'vitest', 'run', '--project', 'int', test, '-t', pattern]
    proc = subprocess.run(cmd, cwd=f'{ROOT}/apps/api', capture_output=True, text=True)
    out = proc.stdout + proc.stderr
    failed = sorted(set(re.findall(r'(?:×|FAIL)\s+.*?> (.+?)(?: \d+ms)?$', out, re.M)))
    summary = [l.strip() for l in out.splitlines() if re.match(r'\s*(Tests|Test Files)\s', l)]
    subprocess.run(['git', 'checkout', '--', *files], cwd=ROOT, check=True)
    row = {'mutation': name, 'test': test, 'exit': proc.returncode, 'failed': failed, 'summary': summary}
    results.append(row)
    print(json.dumps(row, ensure_ascii=False), flush=True)
    with open(OUT, 'a') as fh:
        fh.write(json.dumps(row, ensure_ascii=False) + '\n')
