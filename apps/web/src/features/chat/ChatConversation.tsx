import { MAX_CHAT_BODY, type ChatMessageView } from '@poke-life/contracts';
import { useEffect, useId, useRef, useState } from 'react';
import { formatDateTime } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass, inputClass } from '../../shared/ui/Field.js';
import { ERROR_LINE } from '../orders/OrderPlacedPage.js';
import { conversation, type Chat, type ChatState, type Side } from './chat-live.js';

export const unreadPillClass =
  'inline-flex items-center rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-on-accent';

const bubbleClass = (mine: boolean) =>
  `flex max-w-[85%] flex-col gap-1 rounded-lg px-3.5 py-2.5 ${mine ? 'bg-brand-soft' : 'bg-surface-muted'}`;

export function Announcer({ message, name }: { message: ChatMessageView | null; name: string }) {
  const { t } = useI18n();
  return (
    <p role="status" className="sr-only">
      {message ? t('chat.arrived', { name, body: message.body }) : ''}
    </p>
  );
}

export function ChatConversation({
  side,
  state,
  otherName,
  chat,
  className = '',
}: {
  side: Side;
  state: ChatState;
  otherName: (threadId: string) => string;
  chat: Pick<Chat, 'send' | 'retry'>;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const { messages, outgoing } = conversation(state, side);
  const [draft, setDraft] = useState('');
  const fieldId = useId();
  const log = useRef<HTMLOListElement>(null);
  const count = messages.length + outgoing.length;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [count, state.outgoing]);
  const mine = (message: ChatMessageView) => message.fromStaff === (side === 'staff');
  return (
    <div className={`flex min-h-0 flex-col gap-3 ${className}`}>
      {state.stale ? (
        <p role="alert" className={ERROR_LINE}>
          {t('chat.stale')}
        </p>
      ) : null}
      {state.failed ? (
        <p role="alert" className={ERROR_LINE}>
          {t('errors.generic')}
        </p>
      ) : null}
      {count === 0 ? (
        <p role="status" className="text-sm text-muted">
          {t(state.loading ? 'chat.loading' : 'chat.empty')}
        </p>
      ) : null}
      <ol
        ref={log}
        aria-label={t('chat.history')}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1.5"
      >
        {messages.map((message) => (
          <li
            key={message.id}
            className={`flex flex-col ${mine(message) ? 'items-end' : 'items-start'}`}
          >
            <div className={bubbleClass(mine(message))}>
              <p className="whitespace-pre-wrap wrap-anywhere">{message.body}</p>
              <p className="text-xs text-muted">
                {mine(message) ? t('chat.you') : otherName(message.threadId)} ·{' '}
                <time dateTime={message.createdAt}>
                  {formatDateTime(message.createdAt, locale)}
                </time>
              </p>
            </div>
          </li>
        ))}
        {outgoing.map((item) => (
          <li
            key={`outgoing-${String(item.key)}`}
            data-state={item.failure === null ? 'pending' : 'failed'}
            className="flex flex-col items-end gap-1.5"
          >
            <div className={bubbleClass(true)}>
              <p className="whitespace-pre-wrap wrap-anywhere">{item.body}</p>
              {item.failure === null ? (
                <p className="text-xs text-muted">{t('chat.sending')}</p>
              ) : null}
            </div>
            {item.failure === null ? null : (
              <>
                <p role="alert" className={ERROR_LINE}>
                  {t(`chat.failed.${item.failure}`)}
                </p>
                <button
                  type="button"
                  className={buttonClass('quiet')}
                  onClick={() => {
                    chat.retry(item.key);
                  }}
                >
                  {t('chat.retry')}
                </button>
              </>
            )}
          </li>
        ))}
      </ol>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          chat.send(draft);
          setDraft('');
        }}
      >
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          {t('chat.message')}
        </label>
        <textarea
          id={fieldId}
          name="body"
          rows={2}
          required
          maxLength={MAX_CHAT_BODY}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          className={`${inputClass} py-2`}
        />
        <button type="submit" className={`${buttonClass()} self-end`}>
          {t('chat.send')}
        </button>
      </form>
    </div>
  );
}
