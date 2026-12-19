import json, subprocess, sys, time, os

CLONE = '<scratch>/clone'
LOGDIR = '<scratch>/logs/mutations'
os.makedirs(LOGDIR, exist_ok=True)

GW = 'apps/api/src/modules/chat/chat.gateway.ts'
SV = 'apps/api/src/modules/chat/chat.service.ts'
MG = 'apps/api/prisma/migrations/20261219195646_chat/migration.sql'
CHAT = 'src/modules/chat/chat.int.test.ts'
UNIT = 'src/modules/chat/chat.service.test.ts'
SCHEMA = 'src/modules/prisma/schema.int.test.ts'
AUTHZ = 'test/authz/authz-matrix.int.test.ts'

M = [
  ('m06-check-octet-length', 'CHECK counts bytes (octet_length)', [(MG, 'char_length("body")', 'octet_length("body")')], ['int'], [SCHEMA]),
  ('m15-seed-broadcast-real-only', "a seed thread's chat.message to admins:real only", [
      (GW, "import { REAL_SCOPE } from '../../common/order-watch.js';", "import { REAL_SCOPE } from '../../common/order-watch.js';\nimport { SEED_SANDBOX_ID } from '../demo/sandbox.constants.js';"),
      (GW, 'const scopes = sandboxId === null ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];', 'const scopes = sandboxId === null || sandboxId === SEED_SANDBOX_ID ? [REAL_SCOPE] : [REAL_SCOPE, sandboxId];')], ['int'], [CHAT]),
  ('m17-empty-threads-listed', 'inbox lists threads with no message', [(SV, "        lastMessageAt: { not: null },\n", '')], ['int'], [CHAT]),
  ('m22-message-view-extra-key', 'messages carry an extra senderId', [(SV, '    createdAt: message.createdAt.toISOString(),\n  };', '    createdAt: message.createdAt.toISOString(),\n    senderId: message.senderId,\n  } as ChatMessageView;')], ['int'], [CHAT]),
  ('m23-admin-thread-extra-key', 'admin thread rows carry an extra sandboxId', [(SV, '      customer: thread.customer,\n    }));', '      customer: thread.customer,\n      sandboxId: thread.sandboxId,\n    }));')], ['int'], [CHAT]),
  ('n1-failure-acked-not-found', 'a failed store acks NOT_FOUND instead of INTERNAL', [(GW, "      return { ok: false, code: 'INTERNAL' };", "      return { ok: false, code: 'NOT_FOUND' };")], ['int'], [CHAT]),
  ('n2-failure-log-holds-message', "the failure log line carries the error's message", [(GW, '      this.logger.error(failure(error));', '      this.logger.error(`${failure(error)} ${error instanceof Error ? error.message : String(error)}`);')], ['int'], [CHAT]),
  ('n3-fresh-generator-per-message', 'each message id from a fresh ascendingIds() (plain v7)', [(SV, '          id: this.nextMessageId(),', '          id: ascendingIds()(),')], ['int', 'unit'], [CHAT, UNIT]),
  ('n4-cursor-lte', 'inbox cursor keeps rows at the cursor time (lt -> lte)', [(SV, '[{ lastMessageAt: { lt: at } }, { lastMessageAt: at, id: { lt: id } }]', '[{ lastMessageAt: { lte: at } }, { lastMessageAt: at, id: { lt: id } }]')], ['int'], [CHAT]),
  ('n5-cursor-tie-reversed', 'inbox cursor tie-break on id reversed (lt -> gt)', [(SV, '{ lastMessageAt: at, id: { lt: id } }', '{ lastMessageAt: at, id: { gt: id } }')], ['int'], [CHAT]),
  ('n6-cursor-ignored', 'inbox cursor parsed but ignored', [(SV, '...(after.length > 0 && { OR: after }),', '...(after.length < 0 && { OR: after }),')], ['int'], [CHAT]),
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
    env = dict(os.environ, PATH=os.path.join(CLONE, 'node_modules/.bin') + ':' + os.environ['PATH'], NO_COLOR='1', FORCE_COLOR='0')
    for key, name, edits, projects, files in M:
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
        cmd = ['node', '../../scripts/dev-env.mjs', 'vitest', 'run', *[a for p in projects for a in ('--project', p)], *files]
        t0 = time.time()
        proc = subprocess.run(cmd, cwd=os.path.join(CLONE, 'apps/api'), capture_output=True, text=True, env=env)
        out = proc.stdout + proc.stderr
        failed = [l.strip() for l in out.splitlines() if l.strip().startswith('×')]
        summary = [l.strip() for l in out.splitlines() if l.strip().startswith('Tests ')]
        if not summary:
            verdict = 'ERROR (no test summary)'
        else:
            verdict = 'killed' if proc.returncode != 0 and 'failed' in summary[-1] else ('SURVIVED' if proc.returncode == 0 else 'ERROR')
        with open(os.path.join(LOGDIR, f'{key}.log'), 'w') as f:
            f.write(f'# {key}: {name}\n$ cd apps/api && {" ".join(cmd)}\nload {load} waited {waited}s\n\n{diff}\n---- output\n{out}\nexit {proc.returncode} ({verdict}) {int(time.time()-t0)}s\n')
        subprocess.run(['git', '-C', CLONE, 'checkout', '--', '.'], check=True)
        r = {'id': key, 'change': name, 'files': files, 'exit': proc.returncode, 'verdict': verdict, 'tests': summary[-1] if summary else '', 'failures': [x[:200] for x in failed]}
        print(json.dumps(r), flush=True)
        with open(os.path.join(LOGDIR, 'results.jsonl'), 'a') as f:
            f.write(json.dumps(r) + '\n')
    print('clone clean after run:', repr(subprocess.run(['git', '-C', CLONE, 'status', '--short'], capture_output=True, text=True).stdout))

if __name__ == '__main__':
    if sys.argv[1:] == ['--check']:
        bad = 0
        for key, name, edits, projects, files in M:
            for path, old, new in edits:
                c = open(os.path.join(CLONE, path), encoding='utf-8').read().count(old)
                if c != 1:
                    bad += 1
                    print('MISMATCH', key, path, c)
        print(len(M), 'mutants, bad', bad)
    else:
        run(set(sys.argv[1:]))
