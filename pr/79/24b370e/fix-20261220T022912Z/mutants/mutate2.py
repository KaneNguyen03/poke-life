import json
import subprocess
import sys

ROOT = sys.argv[1]
OUT = sys.argv[2]
LIVE = 'apps/web/src/features/chat/chat-live.ts'
CONV = 'apps/web/src/features/chat/ChatConversation.tsx'
DRAWER = 'apps/web/src/features/chat/ChatDrawer.tsx'
INBOX = 'apps/web/src/features/admin/chat/ChatInbox.tsx'
T_LIVE = 'src/features/chat/chat-live.test.ts'
T_DRAWER = 'src/features/chat/ChatDrawer.test.tsx'
T_INBOX = 'src/features/admin/chat/ChatInbox.test.tsx'

M = [
    ('Q03b the acked message appended without the merge by id', LIVE, "        messages: mergeMessages(state.messages, [sent]),", "        messages: [...state.messages, sent],", T_LIVE),
    ('Q04 no read marker for a message read live', LIVE, "    if (fromOtherSide(message)) void loadMessages(message.threadId);\n", '', T_LIVE),
    ('Q06 a reconnect fetches the customer messages with the drawer closed', LIVE, "openId === null ? null : loadMessages(openId)", "openId === null ? (staff ? null : loadMessages(OWN_THREAD)) : loadMessages(openId)", T_LIVE),
    ('Q07b the drawer for an ADMIN on the customer slot', DRAWER, "  if (session.status !== 'signed-in' || session.user.role !== 'CUSTOMER') return null;", "  if (session.status !== 'signed-in') return null;", T_DRAWER),
    ('Q12 an own message clears an unread marker', LIVE, "            unread: !isOpen(known.id) && (known.unread || fromOtherSide(message)),", "            unread: !isOpen(known.id) && fromOtherSide(message),", T_LIVE),
    ('Q13 a list refetch marks the open thread unread', LIVE, "          page.map((thread) => (isOpen(thread.id) ? { ...thread, unread: false } : thread)),", "          page,", T_LIVE),
    ('R01 an echo matched across threads (N3)', LIVE, "          (!staff || item.threadId === message.threadId) &&\n", '', T_LIVE),
    ('R02 an echo taken for a refused message', LIVE, "          (item.failure === null || item.failure === 'NO_ACK') &&\n", '', T_LIVE),
    ('R03 the customer guard compares with own (N3)', LIVE, "      if (isOpen(threadId)) set({ loading: false, failed: false });", "      if (state.openId === threadId) set({ loading: false, failed: false });", T_LIVE),
    ('R04 the announcement kept across open and close (S3)', LIVE, "      set({ openId: null, arrived: null });", "      set({ openId: null });", T_LIVE),
    ('R05 the inbox announces before it knows the name (S3)', CONV, "      {message && name ? t(", "      {message ? t(", T_INBOX),
    ('R06 no out-of-date line in the inbox (S4)', INBOX, "      {state.stale ? (", "      {state.stale && state.openId !== null ? (", T_INBOX),
    ('R07 a failed list shows loading (S4)', INBOX, "          {state.threads.length > 0 ? null : state.listFailed ? null : (", "          {state.threads.length > 0 ? null : (", T_INBOX),
    ('R08 the launcher kept at the bottom on a phone builder (S5)', DRAWER, "  'max-lg:[html:has([data-testid=bowl-summary])_&]:top-4',\n", '', T_DRAWER),
    ('R10 a fixed launcher (S5)', DRAWER, "'sticky top-[calc(100dvh-3.75rem)] z-10", "'fixed bottom-4 z-10", T_DRAWER),
    ('R11 the drawer mounted after the footer (S5)', 'apps/web/src/app/Shell.tsx', "      <Header />\n      <ChatDrawer />\n", "      <Header />\n", 'src/app/Shell.test.tsx'),
    ('R09 Try again not described by its warning (N1)', CONV, "                  aria-describedby={`${fieldId}-${String(item.key)}`}\n", '', T_DRAWER),
]

results = []
for name, path, old, new, test in M:
    full = f'{ROOT}/{path}'
    source = open(full).read()
    if source.count(old) != 1:
        results.append({'mutant': name, 'error': f'pattern found {source.count(old)} times'})
        continue
    open(full, 'w').write(source.replace(old, new))
    run = subprocess.run(['npx', 'vitest', 'run', '--root', 'apps/web', test], cwd=ROOT, capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '--', path], cwd=ROOT, check=True)
    failed = [line.strip() for line in run.stdout.splitlines() if line.strip().startswith('×')]
    results.append({'mutant': name, 'exit': run.returncode, 'failed': failed[:4]})
    print(name, run.returncode, len(failed), flush=True)

json.dump(results, open(OUT, 'w'), indent=1, ensure_ascii=False)
