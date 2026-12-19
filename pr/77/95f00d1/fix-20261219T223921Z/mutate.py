import json
import re
import subprocess
import sys

ROOT = sys.argv[1]
OUT = sys.argv[2]
ONLY = sys.argv[3:]

GW = 'apps/api/src/modules/chat/chat.gateway.ts'
SVC = 'apps/api/src/modules/chat/chat.service.ts'
MIG = 'apps/api/prisma/migrations/20261219195646_chat/migration.sql'
CHAT = 'src/modules/chat/chat.int.test.ts'
SCHEMA = 'src/modules/prisma/schema.int.test.ts'
AUTHZ = 'test/authz/authz-matrix.int.test.ts'
SEED = '00000000-5eed-4000-8000-000000000001'

M = [
    ('m06-check-counts-bytes', [(MIG, 'CHECK (char_length("body") BETWEEN 1 AND 2000)', 'CHECK (octet_length("body") BETWEEN 1 AND 2000)')],
     SCHEMA, ['accepts the valid rows', 'chat_messages_body_length']),
    ('m15-seed-thread-to-real-admin-only', [(GW, 'const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];',
                                             f"const scopes =\n      sandboxId === null || sandboxId === '{SEED}' ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];")],
     CHAT, ['delivers a seed-sandbox customer']),
    ('m17-inbox-lists-empty-threads', [(SVC, "        ...scopeFor(actor, 'read'),\n        lastMessageAt: { not: null },\n", "        ...scopeFor(actor, 'read'),\n")],
     CHAT, ['shows the real admin every thread']),
    ('m22-message-carries-senderId', [(SVC, '    fromStaff: message.senderId !== customerId,\n', '    fromStaff: message.senderId !== customerId,\n    senderId: message.senderId,\n')],
     CHAT, []),
    ('m23-admin-thread-carries-sandboxId', [(SVC, '      customer: thread.customer,\n', '      customer: thread.customer,\n      sandboxId: thread.sandboxId,\n')],
     CHAT, []),
    ('s1-store-failure-uncaught', [(GW, """    let sent: SentMessage | null;
    try {
      sent = await this.chat.send(actor, parsed.data);
    } catch (error) {
      this.logger.error(failure(error));
      return { ok: false, code: 'INTERNAL' };
    }
""", """    const sent: SentMessage | null = await this.chat.send(actor, parsed.data);
""")],
     CHAT, ['acks INTERNAL when the store fails']),
    ('n2-logs-driver-message', [(GW, '      this.logger.error(failure(error));', "      this.logger.error(failure(error), error instanceof Error ? error.message : '');")],
     CHAT, ['acks INTERNAL when the store fails']),
    ('n4-message-id-v4', [(SVC, '          id: this.nextMessageId(),', '          id: crypto.randomUUID(),')],
     CHAT, ['lists messages stored in one millisecond']),
    ('n4-v7-without-ascending-loop', [(SVC, '    while (id <= this.lastMessageId) id = randomUUIDv7();\n', '')],
     CHAT, ['lists messages stored in one millisecond']),
    ('n5-cursor-by-thread-id', [(SVC, '        ...(after.length > 0 && { OR: after }),\n', ''),
                                (SVC, '      take: limit,\n    });\n    return threads.map', '      take: limit,\n      ...(id ? { cursor: { id }, skip: 1 } : {}),\n    });\n    return threads.map')],
     CHAT, ['pages the inbox after']),
]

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
    cmd = ['node', '../../scripts/dev-env.mjs', 'npx', '--no-install', 'vitest', 'run', '--project', 'int', test]
    if filters:
        cmd += ['-t', '|'.join(re.escape(x) for x in filters)]
    proc = subprocess.run(cmd, cwd=f'{ROOT}/apps/api', capture_output=True, text=True)
    out = re.sub(r'\x1b\[[0-9;]*m', '', proc.stdout + proc.stderr)
    failed = sorted(set(re.findall(r'(?:×|FAIL)\s+.*?> (.+?)(?: \d+ms)?$', out, re.M)))
    summary = [l.strip() for l in out.splitlines() if re.match(r'\s*(Tests|Test Files)\s', l)]
    errors = sorted(set(l.strip()[:200] for l in out.splitlines() if re.match(r'\s*(AssertionError|ZodError|Error: )', l)))
    subprocess.run(['git', 'checkout', '--', *files], cwd=ROOT, check=True)
    row = {'mutation': name, 'test': test, 'exit': proc.returncode, 'failed': failed, 'summary': summary, 'errors': errors[:3]}
    print(json.dumps(row, ensure_ascii=False), flush=True)
    with open(OUT, 'a') as fh:
        fh.write(json.dumps(row, ensure_ascii=False) + '\n')
