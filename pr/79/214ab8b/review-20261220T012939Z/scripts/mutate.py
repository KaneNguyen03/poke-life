import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path('<scratch>/clone')
OUT = pathlib.Path('<scratch>/logs/mutants')
OUT.mkdir(parents=True, exist_ok=True)

LIVE = 'apps/web/src/features/chat/chat-live.ts'
CONV = 'apps/web/src/features/chat/ChatConversation.tsx'
DRAWER = 'apps/web/src/features/chat/ChatDrawer.tsx'
INBOX = 'apps/web/src/features/admin/chat/ChatInbox.tsx'
RT = 'apps/web/src/shared/realtime/realtime.ts'
FIX = 'e2e/fixtures.ts'

T_LIVE = 'src/features/chat/chat-live.test.ts'
T_DRAWER = 'src/features/chat/ChatDrawer.test.tsx'
T_INBOX = 'src/features/admin/chat/ChatInbox.test.tsx'
T_RT = 'src/shared/realtime/realtime.test.ts'
CHAT_UNITS = [T_LIVE, T_DRAWER, T_INBOX]

MUTANTS = [
    ('Q01 a pending message is not shown until its ack', [(LIVE,
        'outgoing: state.outgoing.filter((item) => item.threadId === state.openId),',
        'outgoing: state.outgoing.filter((item) => item.threadId === state.openId && item.failure !== null),')],
     CHAT_UNITS),
    ('Q02 an INTERNAL refusal leaves the message pending for ever', [(LIVE,
        'else failure = ack.code;',
        "else failure = ack.code === 'INTERNAL' ? null : ack.code;")],
     CHAT_UNITS),
    ('Q03 a live chat.message is appended without merging by id (shown twice)', [(LIVE,
        '    take([message]);\n    if (fromOtherSide(message)) void loadMessages',
        '    set({ messages: [...state.messages, message] });\n    if (fromOtherSide(message)) void loadMessages')],
     CHAT_UNITS),
    ('Q03b the acked message is appended without merging by id (shown twice when its own chat.message came first)', [(LIVE,
        '      set({ outgoing: state.outgoing.filter((each) => each.key !== item.key) });\n      take([sent]);',
        '      set({ outgoing: state.outgoing.filter((each) => each.key !== item.key), messages: [...state.messages, sent] });')],
     CHAT_UNITS),
    ('Q04 the read marker is not sent for a message read live in an open thread', [(LIVE,
        '    if (fromOtherSide(message)) void loadMessages(message.threadId);\n',
        '')],
     CHAT_UNITS),
    ('Q05 the inbox hides "Unread" once the pointer is over the thread', [
        (INBOX, "import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';",
                "import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';"),
        (INBOX, '  const { t, locale } = useI18n();\n  const heading',
                '  const { t, locale } = useI18n();\n  const [hovered, setHovered] = useState<string | null>(null);\n  const heading'),
        (INBOX, '                    className={THREAD}\n',
                '                    className={THREAD}\n                    onPointerEnter={() => {\n                      setHovered(thread.id);\n                    }}\n'),
        (INBOX, '{thread.unread ? (', '{thread.unread && hovered !== thread.id ? ('),
     ], CHAT_UNITS),
    ('Q06 a reconnect fetches the customer messages (and moves the read marker) with the drawer closed', [(LIVE,
        'openId === null ? null : loadMessages(openId)',
        'openId === null ? (staff ? null : loadMessages(OWN_THREAD)) : loadMessages(openId)')],
     CHAT_UNITS),
    ('Q07a the drawer is hidden only under /admin/ (renders on /admin)', [
        (DRAWER, "import { useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react';",
                 "import { useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react';\nimport { useLocation } from 'react-router';"),
        (DRAWER, "return useSlot() === 'admin' ? null : <CustomerChat />;",
                 "return useLocation().pathname.startsWith('/admin/') ? null : <CustomerChat />;"),
     ], CHAT_UNITS),
    ('Q07b the drawer renders for an admin account signed in on the customer slot', [(DRAWER,
        "if (session.status !== 'signed-in' || session.user.role !== 'CUSTOMER') return null;",
        "if (session.status !== 'signed-in') return null;")],
     CHAT_UNITS),
    ('Q08 "Load more" drops the cursor', [(LIVE,
        'loadMore: () => (state.more === null ? Promise.resolve() : loadThreads(state.more)),',
        'loadMore: () => (state.more === null ? Promise.resolve() : loadThreads()),')],
     CHAT_UNITS),
    ('Q09 emitWithAck sends on a socket that exists but is not connected', [(RT,
        'if (!socket?.connected) return Promise.reject',
        'if (!socket) return Promise.reject')],
     [T_RT]),
    ('Q10 the at-once onConnect for a late subscriber is dropped', [(RT,
        '  if (hub.live?.socket.connected) listener.onConnect();\n', '')],
     [T_RT]),
    ('Q12 an own message clears an unread marker', [(LIVE,
        'unread: !isOpen(known.id) && (known.unread || fromOtherSide(message)),',
        'unread: !isOpen(known.id) && fromOtherSide(message),')],
     CHAT_UNITS),
    ('Q13 a list refetch marks the open thread unread again', [(LIVE,
        'page.map((thread) => (isOpen(thread.id) ? { ...thread, unread: false } : thread)),',
        'page,')],
     CHAT_UNITS),
    ('Q14 a no-ack mark is matched to a landed message without trimming', [(LIVE,
        "message.body === item.body.trim()", "message.body === item.body")],
     CHAT_UNITS),
    ('Q15 the at-once onConnect wakes every subscriber, not only the new one', [(RT,
        'if (hub.live?.socket.connected) listener.onConnect();',
        'if (hub.live?.socket.connected) for (const each of hub.listeners) each.onConnect();')],
     [T_RT]),
    ('Q16 a refusal empties the kept text', [(LIVE,
        'each.key === item.key ? { ...each, failure } : each,',
        "each.key === item.key ? { ...each, failure, body: '' } : each,")],
     CHAT_UNITS),
]


def apply(changes):
    originals = {}
    for path, old, new in changes:
        p = ROOT / path
        text = originals.get(path) or p.read_text()
        originals.setdefault(path, text)
        current = p.read_text()
        if current.count(old) != 1:
            raise SystemExit(f'{path}: expected one match of {old!r}, found {current.count(old)}')
        p.write_text(current.replace(old, new))
    return originals


def restore(originals):
    for path, text in originals.items():
        (ROOT / path).write_text(text)


def main():
    only = set(sys.argv[1:])
    results = []
    for name, changes, tests in MUTANTS:
        key = name.split()[0]
        if only and key not in only:
            continue
        originals = apply(changes)
        try:
            diff = subprocess.run(['git', 'diff'], cwd=ROOT, capture_output=True, text=True).stdout
            run = subprocess.run(['npx', 'vitest', 'run', '--root', 'apps/web', *tests], cwd=ROOT,
                                 capture_output=True, text=True)
        finally:
            restore(originals)
        out = re.sub(r'\x1b\[[0-9;]*m', '', run.stdout + run.stderr)
        failed = sorted({line.strip() for line in out.splitlines() if line.strip().startswith('×')})
        summary = [line.strip() for line in out.splitlines() if re.match(r'\s*(Tests|Test Files)\s', line)]
        (OUT / f'{key}.txt').write_text(
            f'# {name}\n$ npx vitest run --root apps/web {" ".join(tests)}\nexit={run.returncode}\n\n'
            f'## diff\n{diff}\n## output\n{out}')
        verdict = 'killed' if run.returncode != 0 else 'SURVIVED'
        results.append({'mutant': name, 'exit': run.returncode, 'verdict': verdict,
                        'failed': failed[:6], 'summary': summary})
        print(f'{key} exit={run.returncode} {verdict} {summary}', flush=True)
    clean = subprocess.run(['git', 'status', '--porcelain'], cwd=ROOT, capture_output=True,
                           text=True).stdout
    print('tree clean after run' if clean.strip() == '' else f'TREE NOT CLEAN:\n{clean}')
    prior = OUT / 'results.json'
    existing = json.loads(prior.read_text()) if prior.exists() else []
    keep = [r for r in existing if r['mutant'] not in {x['mutant'] for x in results}]
    prior.write_text(json.dumps(keep + results, indent=1, ensure_ascii=False))


main()
