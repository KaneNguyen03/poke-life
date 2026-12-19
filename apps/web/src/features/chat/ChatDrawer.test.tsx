import type { ChatMessageView, MeResponse } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { solidActions } from '../checkout/test-orders.js';
import { ChatDrawer, DrawerView } from './ChatDrawer.js';
import { OWN_THREAD, type ChatState, type Outgoing } from './chat-live.js';

const session = vi.hoisted((): { state: SessionState } => ({ state: { status: 'signed-out' } }));

vi.mock('../../shared/api/browser.js', () => ({
  clientFor: (slot: string) => ({ slot, getState: () => session.state }),
}));

vi.mock('../auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: (client: ApiClient) => client.getState(),
}));

const GUEST: MeResponse = {
  id: '00000000-0000-4000-8000-000000000003',
  email: 'guest-1@sandbox.invalid',
  name: 'Demo guest',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
  sandboxId: '00000000-0000-4000-8000-000000000502',
};

const THREAD = '00000000-0000-4000-8000-00000000a001';
const REPLY: ChatMessageView = {
  id: '00000000-0000-4000-8000-000000000101',
  threadId: THREAD,
  fromStaff: true,
  body: 'Yes, caught this morning.',
  createdAt: '2026-12-20T03:00:00.000Z',
};

const CLOSED: ChatState = {
  threads: [{ id: THREAD, lastMessageAt: null, unread: false }],
  more: null,
  openId: null,
  messages: [],
  outgoing: [],
  arrived: null,
  listed: true,
  loading: false,
  failed: false,
  stale: false,
};
const OPEN: ChatState = { ...CLOSED, openId: OWN_THREAD };
const sending = (failure: Outgoing['failure']): ChatState => ({
  ...OPEN,
  outgoing: [{ key: 0, threadId: OWN_THREAD, body: 'Is the salmon fresh today?', failure }],
});

const noop = () => undefined;
const chat = { open: noop, close: noop, send: noop, retry: noop };

function drawer(state: ChatState, locale: Locale = 'en') {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <DrawerView state={state} chat={chat} />
    </I18nProvider>,
  );
}

function at(path: string, state: SessionState) {
  session.state = state;
  return renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={[path]}>
        <ChatDrawer />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('where the drawer shows', () => {
  const signedIn: SessionState = { status: 'signed-in', user: GUEST };

  it.each(['/', '/build', '/orders', '/checkout'])(
    'offers the chat on %s to a signed-in customer',
    (path) => {
      expect(at(path, signedIn)).toContain('Chat with us');
    },
  );

  it.each(['/admin/login', '/admin', '/admin/orders', '/admin/chat'])(
    'renders nothing on %s, even while the customer slot is signed in',
    (path) => {
      expect(at(path, signedIn)).toBe('');
    },
  );

  it('renders nothing for a visitor who is not signed in', () => {
    expect(at('/', { status: 'signed-out' })).toBe('');
  });
});

describe('the drawer’s one main action (design §7.4.1)', () => {
  it.each([
    ['open and empty', OPEN],
    ['with messages', { ...OPEN, messages: [REPLY] }],
    ['a message pending', sending(null)],
    ['a message refused', sending('RATE_LIMITED')],
  ] as const)('is "Send" when %s', (_name, state) => {
    expect(solidActions(drawer(state))).toEqual(['Send']);
  });

  it('is none while closed: the launcher is quiet', () => {
    expect(solidActions(drawer(CLOSED))).toEqual([]);
    expect(drawer(CLOSED)).toMatch(/<button [^>]*aria-haspopup="dialog"[^>]*>Chat with us</);
  });
});

describe('a message on its way', () => {
  it('shows as pending until its ack', () => {
    expect(drawer(sending(null))).toMatch(
      /data-state="pending"[^>]*>.*Is the salmon fresh today\?.*Sending…/,
    );
  });

  it.each([
    ['RATE_LIMITED', 'too many messages in a short time'],
    ['VALIDATION_FAILED', 'a message has 1 to 2,000 characters'],
    ['INTERNAL', 'the message could not be saved'],
    ['NO_ACK', 'no answer within 10 seconds'],
  ] as const)('keeps its text and says why when %s, with a quiet "Try again"', (failure, why) => {
    const html = drawer(sending(failure));
    expect(html).toMatch(/data-state="failed"[^>]*>.*Is the salmon fresh today\?/);
    expect(html).toMatch(new RegExp(`role="alert"[^>]*>Not sent: ${why}`));
    expect(html).toMatch(/<button type="button" class="[^"]*border-line-strong[^"]*">Try again</);
  });

  it('says it in Vietnamese too', () => {
    expect(drawer(sending('RATE_LIMITED'), 'vi')).toContain('Chưa gửi: bạn gửi quá nhiều tin');
  });
});

describe('the launcher', () => {
  it('shows "New reply" only while a reply is unread', () => {
    const unread = { ...CLOSED, threads: [{ id: THREAD, lastMessageAt: null, unread: true }] };
    expect(drawer(unread)).toContain('New reply');
    expect(drawer(CLOSED)).not.toContain('New reply');
  });

  it('announces a reply that arrived, once, in a status region', () => {
    expect(drawer({ ...CLOSED, arrived: REPLY })).toContain(
      '<p role="status" class="sr-only">New message from Poke Life: Yes, caught this morning.</p>',
    );
  });
});
