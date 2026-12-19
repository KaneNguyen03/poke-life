import json, subprocess, sys, time, os

CLONE = '<scratch>/clone'
LOGDIR = '<scratch>/logs/mutations'
os.makedirs(LOGDIR, exist_ok=True)

GW = 'apps/api/src/modules/chat/chat.gateway.ts'
SV = 'apps/api/src/modules/chat/chat.service.ts'
RT = 'apps/api/src/modules/realtime/realtime.gateway.ts'
MG = 'apps/api/prisma/migrations/20261219195646_chat/migration.sql'
CT = 'packages/contracts/src/chat.ts'
CHAT = 'src/modules/chat/chat.int.test.ts'
SCHEMA = 'src/modules/prisma/schema.int.test.ts'
AUTHZ = 'test/authz/authz-matrix.int.test.ts'
REALT = 'src/modules/realtime/realtime.gateway.int.test.ts'

M = [
  ('m01-limit-6', 'rate limit off by one: 6 per 10 s', [(GW, 'limit: 5, windowMs', 'limit: 6, windowMs')], [CHAT]),
  ('m02-broadcast-real-only', 'broadcast to admins:real only', [(GW, 'const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];', 'const scopes = [REAL_SCOPE];')], [CHAT]),
  ('m03-sender-from-event', 'senderId taken from the event', [
      (CT, 'export const chatSendSchema = z.object({\n  threadId: z.uuid().optional(),', 'export const chatSendSchema = z.object({\n  senderId: z.uuid().optional(),\n  threadId: z.uuid().optional(),'),
      (SV, 'async send(actor: Actor, { threadId, body }: ChatSend)', 'async send(actor: Actor, { threadId, body, senderId: claimed }: ChatSend)'),
      (SV, 'senderId: actor.userId,', 'senderId: claimed ?? actor.userId,')], [CHAT]),
  ('m04-read-marker-wrong-side', 'read marker set on send for the wrong side', [(SV, '...(fromStaff ? { staffReadAt: at } : { customerReadAt: at })', '...(fromStaff ? { customerReadAt: at } : { staffReadAt: at })')], [CHAT]),
  ('m05-check-0-2000', 'CHECK bounds changed: BETWEEN 0 AND 2000', [(MG, 'BETWEEN 1 AND 2000', 'BETWEEN 0 AND 2000')], [SCHEMA, CHAT]),
  ('m06-check-octet-length', 'CHECK counts bytes: octet_length instead of char_length', [(MG, 'char_length("body")', 'octet_length("body")')], [SCHEMA, CHAT]),
  ('m07-sender-fk-noaction', 'sender FK Cascade changed to NO ACTION', [(MG, 'FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE', 'FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE NO ACTION')], [CHAT]),
  ('m08-admin-room-join-dropped', 'room join dropped: admins join no admin room', [(RT, 'void socket.join([userRoom(actor.userId), ...admins]);', 'void socket.join([userRoom(actor.userId)]);')], [CHAT]),
  ('m09-user-room-join-dropped', 'room join dropped: no user room', [(RT, 'void socket.join([userRoom(actor.userId), ...admins]);', 'void socket.join([...admins]);')], [CHAT]),
  ('m10-admin-list-unscoped', 'scopeFor dropped from the admin list', [(SV, "where: { ...scopeFor(actor, 'read'), lastMessageAt: { not: null } },", 'where: { lastMessageAt: { not: null } },')], [CHAT]),
  ('m10b-admin-list-unscoped-authz-only', 'scopeFor dropped from the admin list, authz matrix alone', [(SV, "where: { ...scopeFor(actor, 'read'), lastMessageAt: { not: null } },", 'where: { lastMessageAt: { not: null } },')], [AUTHZ]),
  ('m11-not-found-leaks-existence', 'NOT_FOUND becomes FORBIDDEN when the thread exists', [
      (SV, '  private async customerThread(', '  async exists(id: string | undefined): Promise<boolean> {\n    return id !== undefined && (await this.prisma.chatThread.count({ where: { id } })) > 0;\n  }\n\n  private async customerThread('),
      (CT, "code: z.enum(['VALIDATION_FAILED', 'NOT_FOUND', 'RATE_LIMITED']),", "code: z.enum(['VALIDATION_FAILED', 'NOT_FOUND', 'RATE_LIMITED', 'FORBIDDEN']),"),
      (GW, "if (!sent) return { ok: false, code: 'NOT_FOUND' };", "if (!sent)\n      return { ok: false, code: (await this.chat.exists(parsed.data.threadId)) ? 'FORBIDDEN' : 'NOT_FOUND' };")], [CHAT]),
  ('m12-no-ack-on-refusal', 'ack dropped on refusal (NOT_FOUND returns nothing)', [
      (GW, "): Promise<ChatSendAck> {", "): Promise<ChatSendAck | undefined> {"),
      (GW, "if (!sent) return { ok: false, code: 'NOT_FOUND' };", 'if (!sent) return undefined;')], [CHAT]),
  ('m13-staff-read-on-read-scope', 'staffReadAt set by any admin who may read (seed thread marked read by every sandbox admin)', [(SV, "where: { id: threadId, ...scopeFor(actor, 'write') },\n      data: { staffReadAt", "where: { id: threadId, ...scopeFor(actor, 'read') },\n      data: { staffReadAt")], [CHAT]),
  ('m14-admin-write-read-scope', 'admin may write in read scope (sandbox admins write to seed threads)', [(SV, "where: { id: threadId, ...scopeFor(actor, 'write') },\n    });\n  }", "where: { id: threadId, ...scopeFor(actor, 'read') },\n    });\n  }")], [CHAT]),
  ('m15-seed-broadcast-real-only', 'a seed-sandbox thread is broadcast to admins:real only', [
      (GW, "import { REAL_SCOPE } from '../../common/order-watch.js';", "import { REAL_SCOPE } from '../../common/order-watch.js';\nimport { SEED_SANDBOX_ID } from '../demo/sandbox.constants.js';"),
      (GW, 'const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];', 'const scopes = sandboxId === null || sandboxId === SEED_SANDBOX_ID ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];')], [CHAT]),
  ('m16-unread-inclusive', 'unread when read marker equals last message (<=)', [(SV, '(readAt === null || readAt < lastMessageAt)', '(readAt === null || readAt <= lastMessageAt)')], [CHAT]),
  ('m17-empty-threads-listed', 'admin inbox lists threads with no message', [(SV, "where: { ...scopeFor(actor, 'read'), lastMessageAt: { not: null } },", "where: { ...scopeFor(actor, 'read') },")], [CHAT]),
  ('m18-own-messages-unfiltered', 'customer messages route not filtered by customer', [(SV, "where: { thread: { customerId } },", 'where: {},')], [CHAT]),
  ('m19-thread-sandbox-from-token', "thread filed under the token's sandbox, not the user row's", [
      (SV, 'const thread = await this.openThread(customerOf(actor));', 'const thread = await this.openThread(customerOf(actor), actor.sandboxId);'),
      (SV, 'private async openThread(customerId: string): Promise<ChatThread> {', 'private async openThread(customerId: string, tokenSandbox?: string | null): Promise<ChatThread> {'),
      (SV, 'data: { id: randomUUID(), customerId, sandboxId },', 'data: { id: randomUUID(), customerId, sandboxId: tokenSandbox === undefined ? sandboxId : tokenSandbox },')], [CHAT]),
  ('m20-window-10001', 'rate window 10,001 ms', [(GW, 'windowMs: 10_000', 'windowMs: 10_001')], [CHAT]),
  ('m21-no-skip-duplicates', 'thread opened without ON CONFLICT DO NOTHING (skipDuplicates dropped)', [(SV, '      skipDuplicates: true,\n', '')], [CHAT]),
  ('m22-message-view-extra-key', 'chat.message / messages carry a key the strict contract refuses (senderId)', [(SV, '    createdAt: message.createdAt.toISOString(),\n  };', '    createdAt: message.createdAt.toISOString(),\n    senderId: message.senderId,\n  } as ChatMessageView;')], [CHAT]),
  ('m23-admin-thread-extra-key', 'admin thread rows carry a key the strict contract refuses (sandboxId)', [(SV, '      customer: thread.customer,\n    }));', '      customer: thread.customer,\n      sandboxId: thread.sandboxId,\n    }));')], [CHAT, AUTHZ]),
]

def wait_load():
    start = time.time()
    while True:
        l = float(open('/proc/loadavg').read().split()[0])
        waited = time.time() - start
        if l <= 6 or (waited >= 480 and l < 8):
            return l, int(waited)
        time.sleep(15)

def run(only):
    results = []
    for key, name, edits, files in M:
        if only and key not in only:
            continue
        subprocess.run(['git', '-C', CLONE, 'checkout', '--', '.'], check=True)
        for path, old, new in edits:
            p = os.path.join(CLONE, path)
            src = open(p, encoding='utf-8').read()
            if src.count(old) != 1:
                raise SystemExit(f'{key}: expected exactly one match in {path} for {old!r}, found {src.count(old)}')
            open(p, 'w', encoding='utf-8').write(src.replace(old, new))
        diff = subprocess.run(['git', '-C', CLONE, 'diff'], capture_output=True, text=True).stdout
        load, waited = wait_load()
        cmd = ['node', '../../scripts/dev-env.mjs', 'vitest', 'run', '--project', 'int', *files]
        t0 = time.time()
        env = dict(os.environ, PATH=os.path.join(CLONE, 'node_modules/.bin') + ':' + os.environ['PATH'], NO_COLOR='1', FORCE_COLOR='0')
        proc = subprocess.run(cmd, cwd=os.path.join(CLONE, 'apps/api'), capture_output=True, text=True, env=env)
        out = proc.stdout + proc.stderr
        failed = [l.strip() for l in out.splitlines() if (' FAIL ' in l or l.strip().startswith('×') or 'AssertionError' in l or 'Test timed out' in l)]
        summary = [l.strip() for l in out.splitlines() if l.strip().startswith('Tests ')]
        if not summary:
            verdict = 'ERROR (no test summary)'
        else:
            verdict = 'killed' if proc.returncode != 0 and 'failed' in summary[-1] else ('SURVIVED' if proc.returncode == 0 else 'ERROR')
        with open(os.path.join(LOGDIR, f'{key}.log'), 'w') as f:
            f.write(f'# {key}: {name}\n$ cd apps/api && {" ".join(cmd)}\nload {load} waited {waited}s\n\n{diff}\n---- output\n{out}\nexit {proc.returncode} ({verdict}) {int(time.time()-t0)}s\n')
        subprocess.run(['git', '-C', CLONE, 'checkout', '--', '.'], check=True)
        first = next((l for l in failed if l.startswith('×') or ' FAIL ' in l), '')
        results.append({'id': key, 'change': name, 'files': files, 'exit': proc.returncode, 'verdict': verdict, 'tests': summary[-1] if summary else '', 'first_failure': first[:220]})
        print(json.dumps(results[-1]), flush=True)
    clean = subprocess.run(['git', '-C', CLONE, 'status', '--short'], capture_output=True, text=True).stdout
    print('clone clean after run:', repr(clean))
    with open(os.path.join(LOGDIR, 'results.jsonl'), 'a') as f:
        for r in results:
            f.write(json.dumps(r) + '\n')

if __name__ == '__main__':
    run(set(sys.argv[1:]))
