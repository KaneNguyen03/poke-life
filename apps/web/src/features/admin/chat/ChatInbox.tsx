import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { clientFor } from '../../../shared/api/browser.js';
import type { ApiClient } from '../../../shared/api/client.js';
import { formatDateTime } from '../../../shared/i18n/format.js';
import { useI18n } from '../../../shared/i18n/i18n.js';
import { cardClass } from '../../../shared/ui/classes.js';
import { buttonClass } from '../../../shared/ui/Field.js';
import { useSession } from '../../auth/session.js';
import { Announcer, ChatConversation, unreadPillClass } from '../../chat/ChatConversation.js';
import { createChat, type Chat, type ChatState } from '../../chat/chat-live.js';
import { ERROR_LINE, viewerOf } from '../../orders/OrderPlacedPage.js';

const THREAD =
  'flex min-h-11 w-full cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-line bg-surface p-3 text-left can-hover:border-line-strong aria-[current=true]:border-2 aria-[current=true]:border-brand aria-[current=true]:bg-brand-soft';

export function InboxView({
  state,
  chat,
}: {
  state: ChatState;
  chat: Pick<Chat, 'open' | 'loadMore' | 'reload' | 'send' | 'retry'>;
}) {
  const { t, locale } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = state.threads.find((thread) => thread.id === state.openId);
  useEffect(() => {
    if (state.openId !== null) heading.current?.focus();
  }, [state.openId]);
  const nameOf = (threadId: string) =>
    state.threads.find((thread) => thread.id === threadId)?.customer?.name ?? '';
  return (
    <section className="flex flex-col gap-5 wrap-break-word">
      <h2 className="text-2xl">{t('admin.chat.title')}</h2>
      <Announcer message={state.arrived} name={nameOf(state.arrived?.threadId ?? '')} />
      {state.stale ? (
        <p role="alert" className={ERROR_LINE}>
          {t('chat.stale')}
        </p>
      ) : null}
      {state.listFailed ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className={ERROR_LINE}>
            {t('errors.generic')}
          </p>
          <button
            type="button"
            className={buttonClass('quiet')}
            onClick={() => {
              void chat.reload();
            }}
          >
            {t('chat.retry')}
          </button>
        </div>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          {state.threads.length > 0 ? null : state.listFailed ? null : (
            <p role="status" className="text-muted">
              {t(state.listed ? 'admin.chat.none' : 'admin.chat.loading')}
            </p>
          )}
          {state.threads.length === 0 ? null : (
            <ul className="flex flex-col gap-2">
              {state.threads.map((thread) => (
                <li key={thread.id}>
                  <button
                    type="button"
                    data-thread-id={thread.id}
                    aria-current={thread.id === state.openId ? 'true' : undefined}
                    className={THREAD}
                    onClick={() => {
                      chat.open(thread.id);
                    }}
                  >
                    <span className="min-w-0 font-semibold">{thread.customer?.name}</span>
                    {thread.unread ? (
                      <span className={unreadPillClass}>{t('admin.chat.unread')}</span>
                    ) : null}
                    {thread.lastMessageAt ? (
                      <time
                        dateTime={thread.lastMessageAt}
                        className="basis-full text-sm text-muted"
                      >
                        {formatDateTime(thread.lastMessageAt, locale)}
                      </time>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {state.more === null ? null : (
            <button
              type="button"
              className={`${buttonClass('quiet')} self-start`}
              onClick={() => {
                void chat.loadMore();
              }}
            >
              {t('admin.chat.more')}
            </button>
          )}
        </div>
        {shown ? (
          <div className={`${cardClass()} flex max-h-[80vh] flex-col gap-3 p-4 lg:p-5`}>
            <h3 ref={heading} tabIndex={-1} className="text-xl">
              {shown.customer?.name}
            </h3>
            <ChatConversation
              key={shown.id}
              side="staff"
              state={state}
              otherName={nameOf}
              chat={chat}
              className="flex-1"
            />
          </div>
        ) : (
          <p className="text-muted">{t('admin.chat.choose')}</p>
        )}
      </div>
    </section>
  );
}

function Inbox({ client }: { client: ApiClient }) {
  const chat = useMemo(() => createChat(client, 'staff'), [client]);
  const state = useSyncExternalStore(chat.listen, chat.getState, chat.getState);
  useEffect(() => chat.follow(), [chat]);
  return <InboxView state={state} chat={chat} />;
}

export function ChatInbox() {
  const admin = clientFor('admin');
  return <Inbox key={viewerOf(useSession(admin))} client={admin} />;
}
