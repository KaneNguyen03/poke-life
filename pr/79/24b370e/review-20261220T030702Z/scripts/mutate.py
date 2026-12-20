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
SHELL = 'apps/web/src/app/Shell.tsx'
T_SHELL = 'src/app/Shell.test.tsx'

T_LIVE = 'src/features/chat/chat-live.test.ts'
T_DRAWER = 'src/features/chat/ChatDrawer.test.tsx'
T_INBOX = 'src/features/admin/chat/ChatInbox.test.tsx'
T_RT = 'src/shared/realtime/realtime.test.ts'
CHAT_UNITS = [T_LIVE, T_DRAWER, T_INBOX]

MUTANTS = [
    ('Q03b the acked message appended without the merge by id', [(LIVE,
        'messages: mergeMessages(state.messages, [sent]),', 'messages: [...state.messages, sent],')], CHAT_UNITS),
    ('Q04 no read marker for a message read live (onEvent refetch removed)', [(LIVE,
        '    if (fromOtherSide(message)) void loadMessages(message.threadId);\n', '')], CHAT_UNITS),
    ('Q05 the inbox hides "Unread" once the pointer is over the thread', [
        (INBOX, "import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';",
                "import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';"),
        (INBOX, '  const { t, locale } = useI18n();\n  const heading',
                '  const { t, locale } = useI18n();\n  const [hovered, setHovered] = useState<string | null>(null);\n  const heading'),
        (INBOX, '                    className={THREAD}\n',
                '                    className={THREAD}\n                    onPointerEnter={() => {\n                      setHovered(thread.id);\n                    }}\n'),
        (INBOX, '{thread.unread ? (', '{thread.unread && hovered !== thread.id ? ('),
     ], CHAT_UNITS),
    ('Q06 a reconnect fetches the customer messages with the drawer closed', [(LIVE,
        'openId === null ? null : loadMessages(openId)',
        'openId === null ? (staff ? null : loadMessages(OWN_THREAD)) : loadMessages(openId)')], CHAT_UNITS),
    ('Q07b the drawer renders for an ADMIN account on the customer slot', [(DRAWER,
        "if (session.status !== 'signed-in' || session.user.role !== 'CUSTOMER') return null;",
        "if (session.status !== 'signed-in') return null;")], CHAT_UNITS),
    ('Q12 an own message clears an unread marker', [(LIVE,
        'unread: !isOpen(known.id) && (known.unread || fromOtherSide(message)),',
        'unread: !isOpen(known.id) && fromOtherSide(message),')], CHAT_UNITS),
    ('Q13 a list refetch marks the open thread unread again', [(LIVE,
        'page.map((thread) => (isOpen(thread.id) ? { ...thread, unread: false } : thread)),', 'page,')], CHAT_UNITS),
    ('R01 B1 key removed from the inbox conversation', [(INBOX, '              key={shown.id}\n', '')], CHAT_UNITS),
    ('R02 echo matched across threads (thread check dropped)', [(LIVE,
        "          (!staff || item.threadId === message.threadId) &&\n", '')], CHAT_UNITS),
    ('R03 echo may take a refused message', [(LIVE,
        "          (item.failure === null || item.failure === 'NO_ACK') &&\n", '')], CHAT_UNITS),
    ('R04 an already-known own message takes a pending one (known check dropped)', [(LIVE,
        'if (known.has(message.id) || fromOtherSide(message)) continue;', 'if (fromOtherSide(message)) continue;')], CHAT_UNITS),
    ('R05 a landed message no longer clears a Not confirmed mark', [(LIVE,
        "(item.failure === null || item.failure === 'NO_ACK') &&", '(item.failure === null) &&')], CHAT_UNITS),
    ('R06 opening keeps the last announcement', [(LIVE,
        '        arrived: null,\n        loading: true,', '        loading: true,')], CHAT_UNITS),
    ('R07 closing keeps the last announcement', [(LIVE,
        'set({ openId: null, arrived: null });', 'set({ openId: null });')], CHAT_UNITS),
    ('R08 announced before the sender name is known', [(CONV,
        '{message && name ?', '{message ?')], CHAT_UNITS),
    ('R09 no out-of-date line in the inbox', [(INBOX, '{state.stale ? (', '{false ? (')], CHAT_UNITS),
    ('R10 the failed list\'s Try again does not refetch', [(INBOX, 'void chat.reload();', 'void chat.loadMore();')], CHAT_UNITS),
    ('R11 a list that loads again keeps the failed line', [(LIVE,
        '        listFailed: false,\n      });', '      });')], CHAT_UNITS),
    ('R12 no out-of-date line in the drawer', [(DRAWER, '{state.stale ? (', '{false ? (')], CHAT_UNITS),
    ('R13 the launcher is not sticky', [(DRAWER,
        "'sticky top-[calc(100dvh-3.75rem)]", "'top-[calc(100dvh-3.75rem)]")], CHAT_UNITS),
    ('R14 the launcher region is a plain div (no landmark)', [
        (DRAWER, '<aside aria-label={t(\'chat.title\')} className={LAUNCHER}>', '<div aria-label={t(\'chat.title\')} className={LAUNCHER}>'),
        (DRAWER, '    </aside>\n', '    </div>\n')], CHAT_UNITS),
    ('R15 Try again no longer described by the Not confirmed line', [(CONV,
        '                  aria-describedby={`${fieldId}-${String(item.key)}`}\n', '')], CHAT_UNITS),
    ('R16 status guards back to openId === threadId (customer alias)', [(LIVE,
        'if (isOpen(threadId)) set({ loading: false, failed: false });',
        'if (state.openId === threadId) set({ loading: false, failed: false });')], CHAT_UNITS),
    ('R17 the drawer mounted after the footer again', [
        (SHELL, '      <Header />\n      <ChatDrawer />\n', '      <Header />\n'),
        (SHELL, '      </footer>\n', '      </footer>\n      <ChatDrawer />\n')], [T_SHELL]),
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
