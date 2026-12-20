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

M_ALL = [
    ('m01 nothing shown while sending', LIVE, "      set({ outgoing: [...state.outgoing, item] });\n", '', T_LIVE),
    ('m02 ack time limit 5 s', LIVE, 'export const ACK_TIMEOUT_MS = 10_000;', 'export const ACK_TIMEOUT_MS = 5_000;', T_LIVE),
    ('m03 a refused message is dropped', LIVE, "        outgoing: state.outgoing.map((each) => (each.key === item.key ? { ...each, failure } : each)),", "        outgoing: state.outgoing.filter((each) => each.key !== item.key),", T_LIVE),
    ('m04 retry does not resend', LIVE, "      void deliver(again);\n", '', T_LIVE),
    ('m05 no-ack treated as sent', LIVE, "    } catch {\n      failure = 'NO_ACK';\n    }", "    } catch {\n      failure = null;\n    }", T_LIVE),
    ('m06 a no-ack mark stays after the message lands', LIVE, "          item.failure !== 'NO_ACK' || !landed.some((message) => message.body === item.body.trim()),", "          item.failure !== 'NO_ACK' || landed.length < 0,", T_LIVE),
    ('m07 history replaces live messages', LIVE, "      messages: mergeMessages(state.messages, messages),", "      messages: [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),", T_LIVE),
    ('m08 merge keeps duplicates', LIVE, "  for (const message of incoming) byId.set(message.id, message);\n  return [...byId.values()].sort(oldestFirst);", "  return [...list, ...incoming].sort(oldestFirst);", T_LIVE),
    ('m09 stale cleared before catching up', LIVE, "        onConnect: () => {\n          const openId = state.openId;", "        onConnect: () => {\n          set({ stale: false });\n          const openId = state.openId;", T_LIVE),
    ('m10 no catch-up of messages on reconnect', LIVE, "            openId === null ? null : loadMessages(openId),", "            null,", T_LIVE),
    ('m11 opening keeps unread', LIVE, "          !staff || thread.id === threadId ? { ...thread, unread: false } : thread,", "          thread,", T_LIVE),
    ('m12 opening clears every thread', LIVE, "          !staff || thread.id === threadId ? { ...thread, unread: false } : thread,", "          ({ ...thread, unread: false }),", T_LIVE),
    ('m13 an older server row overwrites a newer local one', LIVE, "    if (!known || (thread.lastMessageAt ?? '') >= (known.lastMessageAt ?? ''))", "    if (!known || thread.lastMessageAt !== undefined)", T_LIVE),
    ('m14 closing drops pending messages', LIVE, "      set({ openId: null });", "      set({ openId: null, outgoing: [] });", T_LIVE),
    ('m15 own messages announced', LIVE, "    if (fromOtherSide(message) && !seen) set({ arrived: message });", "    if (!seen) set({ arrived: message });", T_LIVE),
    ('m16 a repeated message announced again', LIVE, "    if (fromOtherSide(message) && !seen) set({ arrived: message });", "    if (fromOtherSide(message)) set({ arrived: message });", T_LIVE),
    ('m17 cursor is the id alone', LIVE, "          ? `${last.lastMessageAt}_${last.id}`", "          ? last.id", T_LIVE),
    ('m18 a new message does not move its thread', LIVE, "            lastMessageAt: message.createdAt,\n", '', T_LIVE),
    ('m19 the open thread is marked unread', LIVE, "            unread: !isOpen(known.id) && (known.unread || fromOtherSide(message)),", "            unread: known.unread || fromOtherSide(message),", T_LIVE),
    ('m20 an unknown thread is not fetched', LIVE, "    else void loadThreads();\n", '', T_LIVE),
    ('m21 a first-page reload resets load more', LIVE, "        ...(cursor !== undefined || !state.listed ? { more: next } : {}),", "        more: next,", T_LIVE),
    ('m22 admin reply without its thread', LIVE, "      const payload = staff ? { threadId: item.threadId, body: item.body } : { body: item.body };", "      const payload = { body: item.body };", T_LIVE),
    ('m23 the drawer on admin pages', DRAWER, "  return useSlot() === 'admin' ? null : <CustomerChat />;", "  useSlot();\n  return <CustomerChat />;", T_DRAWER),
    ('m24 the drawer for a signed-out visitor', DRAWER, "  if (session.status !== 'signed-in' || session.user.role !== 'CUSTOMER') return null;\n  return <Drawer key={session.user.id} client={client} />;", "  return <Drawer key={session.status === 'signed-in' ? session.user.id : 'x'} client={client} />;", T_DRAWER),
    ('m25 a solid launcher', DRAWER, "        className={buttonClass('quiet')}\n        onClick={() => {\n          chat.open(OWN_THREAD);", "        className={buttonClass()}\n        onClick={() => {\n          chat.open(OWN_THREAD);", T_DRAWER),
    ('m26 a solid "Try again"', CONV, "                  className={buttonClass('quiet')}", "                  className={buttonClass()}", T_DRAWER),
    ('m27 a quiet "Send"', CONV, "        <button type=\"submit\" className={`${buttonClass()} self-end`}>", "        <button type=\"submit\" className={`${buttonClass('quiet')} self-end`}>", T_DRAWER),
    ('m28 no "Sending..." line', CONV, "                <p className=\"text-xs text-muted\">{t('chat.sending')}</p>", "                null", T_DRAWER),
    ('m29 no reason for a refusal', CONV, "                  {t(`chat.failed.${item.failure}`)}", "                  {t('errors.generic')}", T_DRAWER),
    ('m30 the refused text is not shown', CONV, "              <p className=\"whitespace-pre-wrap wrap-anywhere\">{item.body}</p>", "              <p className=\"whitespace-pre-wrap wrap-anywhere\" />", T_DRAWER),
    ('m31 "New reply" always', DRAWER, "        {state.threads.some((thread) => thread.unread) ? (", "        {state.threads.length >= 0 ? (", T_DRAWER),
    ('m32 nothing announced', CONV, "      {message ? t('chat.arrived', { name, body: message.body }) : ''}", "      {''}", T_DRAWER),
    ('m33 a solid "Load more"', INBOX, "              className={`${buttonClass('quiet')} self-start`}", "              className={`${buttonClass()} self-start`}", T_INBOX),
    ('m34 "Unread" on every thread', INBOX, "                    {thread.unread ? (", "                    {thread.id ? (", T_INBOX),
    ('m35 the open thread not marked current', INBOX, "                    aria-current={thread.id === state.openId ? 'true' : undefined}", "                    aria-current={undefined}", T_INBOX),
    ('m36 "Load more" always', INBOX, "          {state.more === null ? null : (", "          {state.more === undefined ? null : (", T_INBOX),
    ('m37 "No conversations" while loading', INBOX, "              {t(state.listed ? 'admin.chat.none' : 'admin.chat.loading')}", "              {t('admin.chat.none')}", T_INBOX),
    ('m38 a quiet "Send" in the inbox', CONV, "        <button type=\"submit\" className={`${buttonClass()} self-end`}>", "        <button type=\"submit\" className={`${buttonClass('quiet')} self-end`}>", T_INBOX),
    ('m39 the drawer inside main', 'apps/web/src/app/Shell.tsx', "        <Outlet />\n      </main>", "        <Outlet />\n        <ChatDrawer />\n      </main>", 'src/app/Shell.test.tsx'),
    ('m40 no inbox link in the admin nav', 'apps/web/src/features/admin/layout/AdminLayout.tsx', "          <NavLink to=\"/admin/chat\" className={ADMIN_LINK}>", "          <NavLink to=\"/admin/support\" className={ADMIN_LINK}>", 'src/features/admin/layout/AdminLayout.test.tsx'),
    ('m41 the inbox route elsewhere', 'apps/web/src/app/routes.tsx', "            path: 'chat',", "            path: 'support',", 'src/app/routes.test.tsx'),
    ('m42 send while not connected', 'apps/web/src/shared/realtime/realtime.ts', "  if (!socket?.connected) return Promise.reject(new Error('The socket is not connected.'));", "  if (!socket) return Promise.reject(new Error('The socket is not connected.'));", 'src/shared/realtime/realtime.test.ts'),
    ('m43 send with no time limit', 'apps/web/src/shared/realtime/realtime.ts', "  return socket.timeout(timeoutMs).emitWithAck(event, payload);", "  return socket.emitWithAck(event, payload);", 'src/shared/realtime/realtime.test.ts'),
]
M_EXTRA = [
    ('m06b a no-ack mark never drops', LIVE, "          item.failure !== 'NO_ACK' || !landed.some((message) => message.body === item.body.trim()),", "          item.failure !== 'NO_ACK' || landed.length < 1e9,", T_LIVE),
]
M = M_ALL if len(sys.argv) < 4 else [each for each in M_ALL + M_EXTRA if each[0].split(' ')[0] in sys.argv[3].split(',')]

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
