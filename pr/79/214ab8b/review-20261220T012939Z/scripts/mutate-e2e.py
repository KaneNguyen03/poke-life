import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path('<scratch>/clone')
OUT = pathlib.Path('<scratch>/logs/mutants-e2e')
OUT.mkdir(parents=True, exist_ok=True)
LIVE = 'apps/web/src/features/chat/chat-live.ts'
RT = 'apps/web/src/shared/realtime/realtime.ts'
FIX = 'e2e/fixtures.ts'
INBOX = 'apps/web/src/features/admin/chat/ChatInbox.tsx'
TRACK = ['e2e/tracking.spec.ts', 'e2e/orders.spec.ts', 'e2e/admin-orders.spec.ts']
CHAT = ['e2e/chat.spec.ts']

DROP_AT_ONCE = (RT, '  if (hub.live?.socket.connected) listener.onConnect();\n', '')
LOOSE_WAIT = (FIX, 'await expect.poll(() => [started >= 2, pending.size]).toEqual([true, 0]);',
              'await expect.poll(() => [started >= 1, pending.size]).toEqual([true, 0]);')
MUTANTS = {
    'E1': ('the at-once onConnect dropped (Q10), order e2e', [DROP_AT_ONCE], TRACK),
    'E2': ('the at-once onConnect dropped and openLiveOrder waits for one order fetch, not two', [DROP_AT_ONCE, LOOSE_WAIT], TRACK),
    'E3': ('the acked message appended without merging by id (Q03b), chat e2e', [(LIVE,
        '      set({ outgoing: state.outgoing.filter((each) => each.key !== item.key) });\n      take([sent]);',
        '      set({ outgoing: state.outgoing.filter((each) => each.key !== item.key), messages: [...state.messages, sent] });')], CHAT),
    'E4': ('no read marker for a message read live (Q04), chat e2e', [(LIVE,
        '    if (fromOtherSide(message)) void loadMessages(message.threadId);\n', '')], CHAT),
    'E5': ('a reconnect moves the customer read marker with the drawer closed (Q06), chat e2e', [(LIVE,
        'openId === null ? null : loadMessages(openId)',
        'openId === null ? (staff ? null : loadMessages(OWN_THREAD)) : loadMessages(openId)')], CHAT),
}


def sh(cmd):
    run = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, shell=True)
    return run.returncode, re.sub(r'\x1b\[[0-9;]*m', '', run.stdout + run.stderr)


def main():
    keys = sys.argv[1:] or list(MUTANTS)
    results = []
    for key in keys:
        name, changes, specs = MUTANTS[key]
        originals = {}
        for path, old, new in changes:
            p = ROOT / path
            text = p.read_text()
            originals.setdefault(path, text)
            assert text.count(old) == 1, (path, old)
            p.write_text(text.replace(old, new))
        try:
            _, diff = sh('git diff')
            build_rc, build_out = sh('npm run build -w @poke-life/web')
            cmd = f'npx playwright test {" ".join(specs)}'
            rc, out = sh(cmd)
        finally:
            for path, text in originals.items():
                (ROOT / path).write_text(text)
        failed = [l.strip() for l in out.splitlines() if l.strip().startswith('✘')]
        summary = [l.strip() for l in out.splitlines() if re.match(r'\s*\d+ (passed|failed|flaky)', l)]
        (OUT / f'{key}.txt').write_text(f'# {key} {name}\n$ npm run build -w @poke-life/web (exit {build_rc})\n$ {cmd}\nexit={rc}\n\n## diff\n{diff}\n## output\n{out}')
        verdict = 'killed' if rc != 0 else 'SURVIVED'
        results.append({'mutant': f'{key} {name}', 'exit': rc, 'verdict': verdict, 'failed': failed, 'summary': summary})
        print(f'{key} build={build_rc} exit={rc} {verdict} {summary} {failed}', flush=True)
    rc, _ = sh('npm run build -w @poke-life/web')
    _, status = sh('git status --porcelain')
    print(f'restored web build exit={rc}; tree clean: {status.strip() == ""}')
    prior = OUT / 'results.json'
    existing = json.loads(prior.read_text()) if prior.exists() else []
    names = {r['mutant'] for r in results}
    prior.write_text(json.dumps([r for r in existing if r['mutant'] not in names] + results, indent=1, ensure_ascii=False))


main()
