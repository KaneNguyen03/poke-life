import { useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient } from '../../shared/api/client.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { useSession, useSlot } from '../auth/session.js';
import { ERROR_LINE } from '../orders/OrderPlacedPage.js';
import { Announcer, ChatConversation, unreadPillClass } from './ChatConversation.js';
import { createChat, OWN_THREAD, type Chat, type ChatState } from './chat-live.js';

const LAUNCHER = [
  'fixed right-gutter bottom-4 z-10 md:right-gutter-lg [html:has(&)]:scroll-pb-20',
  'max-lg:[html:has([data-testid=bowl-summary])_&]:bottom-30',
  'max-lg:[html:has([data-testid=bowl-summary])_&]:[position-anchor:--chat-bar]',
  'max-lg:[html:has([data-testid=bowl-summary])_&]:bottom-[max(1rem,calc(anchor(top)+0.75rem))]',
  'max-lg:[html:has(&)_[data-testid=bowl-summary]]:[anchor-name:--chat-bar]',
  'max-lg:[html:has(&):has([data-testid=bowl-summary])]:scroll-pb-46',
].join(' ');

const DRAWER =
  'fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md flex-col gap-4 rounded-l-xl bg-surface p-5 text-ink shadow-(--shadow-lg) backdrop:bg-canvas/80 open:flex';

export function DrawerView({
  state,
  chat,
}: {
  state: ChatState;
  chat: Pick<Chat, 'open' | 'close' | 'send' | 'retry'>;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = state.openId !== null;
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  const announcer = <Announcer message={state.arrived} name={t('chat.staff')} />;
  return (
    <aside aria-label={t('chat.title')} className={LAUNCHER}>
      <button
        type="button"
        aria-haspopup="dialog"
        className={`${buttonClass('quiet')} shadow-(--shadow-lg)`}
        onClick={() => {
          chat.open(OWN_THREAD);
        }}
      >
        {t('chat.open')}
        {state.threads.some((thread) => thread.unread) ? (
          <>
            {' '}
            <span className={unreadPillClass}>{t('chat.unread')}</span>
          </>
        ) : null}
      </button>
      {open ? null : announcer}
      <dialog ref={dialog} aria-labelledby={titleId} onClose={chat.close} className={DRAWER}>
        {open ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <h2 id={titleId} className="text-xl">
                {t('chat.title')}
              </h2>
              <button
                type="button"
                className={buttonClass('text')}
                onClick={() => {
                  dialog.current?.close();
                }}
              >
                {t('chat.close')}
              </button>
            </div>
            {state.stale ? (
              <p role="alert" className={ERROR_LINE}>
                {t('chat.stale')}
              </p>
            ) : null}
            <ChatConversation
              side="customer"
              state={state}
              otherName={() => t('chat.staff')}
              chat={chat}
              className="flex-1"
            />
            {announcer}
          </>
        ) : null}
      </dialog>
    </aside>
  );
}

function Drawer({ client }: { client: ApiClient }) {
  const chat = useMemo(() => createChat(client, 'customer'), [client]);
  const state = useSyncExternalStore(chat.listen, chat.getState, chat.getState);
  useEffect(() => chat.follow(), [chat]);
  return <DrawerView state={state} chat={chat} />;
}

function CustomerChat() {
  const client = clientFor('customer');
  const session = useSession(client);
  if (session.status !== 'signed-in' || session.user.role !== 'CUSTOMER') return null;
  return <Drawer key={session.user.id} client={client} />;
}

export function ChatDrawer() {
  return useSlot() === 'admin' ? null : <CustomerChat />;
}
