import type { AdminChatThreadView } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../../../shared/i18n/i18n.js';
import { solidActions } from '../../checkout/test-orders.js';
import type { ChatState } from '../../chat/chat-live.js';
import { InboxView } from './ChatInbox.js';

const LAN = '00000000-0000-4000-8000-00000000a001';
const MINH = '00000000-0000-4000-8000-00000000a002';
const row = (id: string, name: string, unread: boolean): AdminChatThreadView => ({
  id,
  lastMessageAt: '2026-12-20T03:00:00.000Z',
  unread,
  customer: { id: `${id.slice(0, -4)}c${id.slice(-3)}`, name },
});

const LISTED: ChatState = {
  threads: [row(LAN, 'Lan', true), row(MINH, 'Minh', false)],
  more: null,
  openId: null,
  messages: [],
  outgoing: [],
  arrived: null,
  listed: true,
  listFailed: false,
  loading: false,
  failed: false,
  stale: false,
};

const noop = () => undefined;
const chat = {
  open: noop,
  loadMore: () => Promise.resolve(),
  reload: () => Promise.resolve(),
  send: noop,
  retry: noop,
};

const inbox = (state: ChatState) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <InboxView state={state} chat={chat} />
    </I18nProvider>,
  );

const threadButtons = (html: string) =>
  [...html.matchAll(/<button type="button" data-thread-id="[^"]*"([^>]*)>(.*?)<\/button>/g)].map(
    ([, attributes = '', inner = '']) =>
      `${inner
        .replace(/<time.*<\/time>/, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()}${attributes.includes('aria-current="true"') ? ' (open)' : ''}`,
  );

describe('the inbox’s one main action (design §7.4.1)', () => {
  it.each([
    ['no conversation yet', { ...LISTED, threads: [] }],
    ['no conversation open', LISTED],
    ['more to load', { ...LISTED, more: '2026-12-20T03:00:00.000Z_x' }],
  ] as const)('is none with %s', (_name, state) => {
    expect(solidActions(inbox(state))).toEqual([]);
  });

  it.each([
    ['open', { ...LISTED, openId: LAN }],
    [
      'with a reply pending',
      { ...LISTED, openId: LAN, outgoing: [{ key: 0, threadId: LAN, body: 'Yes', failure: null }] },
    ],
    [
      'with a reply refused',
      {
        ...LISTED,
        openId: LAN,
        outgoing: [{ key: 0, threadId: LAN, body: 'Yes', failure: 'INTERNAL' as const }],
      },
    ],
  ] as const)('is "Send" with a conversation %s', (_name, state) => {
    expect(solidActions(inbox(state))).toEqual(['Send']);
  });
});

describe('the thread list', () => {
  it('marks each unread thread with the word "Unread", and the open one as current', () => {
    expect(threadButtons(inbox(LISTED))).toEqual(['Lan Unread', 'Minh']);
    expect(threadButtons(inbox({ ...LISTED, openId: MINH }))).toEqual([
      'Lan Unread',
      'Minh (open)',
    ]);
  });

  it('offers "Load more" only while the server has more', () => {
    expect(inbox(LISTED)).not.toContain('Load more');
    expect(inbox({ ...LISTED, more: '2026-12-20T03:00:00.000Z_x' })).toContain('Load more');
  });

  it('says it is loading before the first page, and that there is nothing after it', () => {
    expect(inbox({ ...LISTED, threads: [], listed: false })).toContain(
      'Loading the conversations…',
    );
    expect(inbox({ ...LISTED, threads: [] })).toContain('No conversations yet.');
  });
});

describe('what the inbox says about itself, with no thread open (S4)', () => {
  it('says it may be out of date while the socket is down', () => {
    expect(inbox({ ...LISTED, stale: true })).toMatch(
      /role="alert"[^>]*>This chat may be out of date/,
    );
  });

  it('says the first page failed, with a quiet "Try again", instead of loading for ever', () => {
    const html = inbox({ ...LISTED, threads: [], listed: false, listFailed: true });
    expect(html).not.toContain('Loading the conversations');
    expect(html).toMatch(/role="alert"[^>]*>Something went wrong/);
    expect(html).toMatch(/<button type="button" class="[^"]*border-line-strong[^"]*">Try again</);
    expect(solidActions(html)).toEqual([]);
  });
});

describe('announcing a new message (S3)', () => {
  const arrived = {
    id: '00000000-0000-4000-8000-000000000201',
    threadId: LAN,
    fromStaff: false,
    body: 'A question',
    createdAt: '2026-12-20T03:00:00.000Z',
  };
  const status = (html: string) => /<p role="status" class="sr-only">([^<]*)<\/p>/.exec(html)?.[1];

  it('waits for the sender’s name, so a new conversation is announced once, with it', () => {
    expect(status(inbox({ ...LISTED, threads: [], arrived }))).toBe(undefined);
    expect(status(inbox({ ...LISTED, arrived }))).toBe('New message from Lan: A question');
  });
});
