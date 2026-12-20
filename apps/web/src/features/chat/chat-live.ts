import {
  adminChatThreadSchema,
  CHAT_MESSAGE,
  CHAT_SEND,
  chatMessageSchema,
  chatSendAckSchema,
  chatThreadSchema,
  type AdminChatThreadView,
  type ChatMessageView,
  type ChatSendAck,
  type ChatThreadView,
} from '@poke-life/contracts';
import type { ApiClient } from '../../shared/api/client.js';
import { emitWithAck, subscribe } from '../../shared/realtime/realtime.js';

export const ACK_TIMEOUT_MS = 10_000;
export const THREAD_PAGE = 20;
export const OWN_THREAD = 'own';

export type Side = 'customer' | 'staff';
export type Thread = ChatThreadView & Partial<Pick<AdminChatThreadView, 'customer'>>;
export type SendFailure = Extract<ChatSendAck, { ok: false }>['code'] | 'NO_ACK';

export interface Outgoing {
  key: number;
  threadId: string;
  body: string;
  failure: SendFailure | null;
}

export interface ChatState {
  threads: readonly Thread[];
  more: string | null;
  openId: string | null;
  messages: readonly ChatMessageView[];
  outgoing: readonly Outgoing[];
  arrived: ChatMessageView | null;
  listed: boolean;
  listFailed: boolean;
  loading: boolean;
  failed: boolean;
  stale: boolean;
}

const newestFirst = (a: Thread, b: Thread) =>
  (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '') || b.id.localeCompare(a.id);
const oldestFirst = (a: ChatMessageView, b: ChatMessageView) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

export function mergeThreads(list: readonly Thread[], incoming: readonly Thread[]): Thread[] {
  const byId = new Map(list.map((thread) => [thread.id, thread]));
  for (const thread of incoming) {
    const known = byId.get(thread.id);
    if (!known || (thread.lastMessageAt ?? '') >= (known.lastMessageAt ?? ''))
      byId.set(thread.id, { ...known, ...thread });
  }
  return [...byId.values()].sort(newestFirst);
}

export function mergeMessages(
  list: readonly ChatMessageView[],
  incoming: readonly ChatMessageView[],
): ChatMessageView[] {
  const byId = new Map(list.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort(oldestFirst);
}

export function conversation(state: ChatState, side: Side) {
  return {
    messages: state.messages.filter(
      (message) => side === 'customer' || message.threadId === state.openId,
    ),
    outgoing: state.outgoing.filter((item) => item.threadId === state.openId),
  };
}

export function createChat(client: ApiClient, side: Side, ackTimeoutMs = ACK_TIMEOUT_MS) {
  const staff = side === 'staff';
  const listeners = new Set<() => void>();
  let state: ChatState = {
    threads: [],
    more: null,
    openId: null,
    messages: [],
    outgoing: [],
    arrived: null,
    listed: false,
    listFailed: false,
    loading: false,
    failed: false,
    stale: false,
  };
  let nextKey = 0;
  const set = (change: Partial<ChatState>) => {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  };
  const fromOtherSide = (message: ChatMessageView) => message.fromStaff !== staff;
  const isOpen = (threadId: string) =>
    staff ? state.openId === threadId : state.openId === OWN_THREAD;

  const take = (messages: readonly ChatMessageView[]) => {
    const known = new Set(state.messages.map((message) => message.id));
    let outgoing = state.outgoing;
    for (const message of messages) {
      if (known.has(message.id) || fromOtherSide(message)) continue;
      const echoed = outgoing.find(
        (item) =>
          (item.failure === null || item.failure === 'NO_ACK') &&
          (!staff || item.threadId === message.threadId) &&
          item.body.trim() === message.body,
      );
      outgoing = outgoing.filter((item) => item !== echoed);
    }
    set({ messages: mergeMessages(state.messages, messages), outgoing });
  };

  const loadMessages = async (threadId: string) => {
    const path = staff
      ? `/admin/chat/threads/${encodeURIComponent(threadId)}/messages`
      : '/chat/thread/messages';
    try {
      take(await client.request(path, chatMessageSchema.array()));
      if (isOpen(threadId)) set({ loading: false, failed: false });
    } catch {
      if (isOpen(threadId)) set({ loading: false, failed: true });
    }
  };

  const loadThreads = async (cursor?: string) => {
    try {
      const page: Thread[] = staff
        ? await client.request(
            `/admin/chat/threads?limit=${String(THREAD_PAGE)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
            adminChatThreadSchema.array(),
          )
        : [await client.request('/chat/thread', chatThreadSchema)];
      const last = page.at(-1);
      const next =
        staff && page.length === THREAD_PAGE && last?.lastMessageAt
          ? `${last.lastMessageAt}_${last.id}`
          : null;
      set({
        threads: mergeThreads(
          state.threads,
          page.map((thread) => (isOpen(thread.id) ? { ...thread, unread: false } : thread)),
        ),
        ...(cursor !== undefined || !state.listed ? { more: next } : {}),
        listed: true,
        listFailed: false,
      });
    } catch {
      set({ listFailed: true });
    }
  };

  const onEvent = (message: ChatMessageView) => {
    const seen = state.messages.some((each) => each.id === message.id);
    if (fromOtherSide(message) && !seen) set({ arrived: message });
    const known = state.threads.find((thread) => thread.id === message.threadId);
    if (known)
      set({
        threads: mergeThreads(state.threads, [
          {
            ...known,
            lastMessageAt: message.createdAt,
            unread: !isOpen(known.id) && (known.unread || fromOtherSide(message)),
          },
        ]),
      });
    else void loadThreads();
    if (!isOpen(message.threadId)) return;
    take([message]);
    if (fromOtherSide(message)) void loadMessages(message.threadId);
  };

  const deliver = async (item: Outgoing) => {
    let failure: SendFailure | null = 'NO_ACK';
    let sent: ChatMessageView | null = null;
    try {
      const payload = staff ? { threadId: item.threadId, body: item.body } : { body: item.body };
      const ack = chatSendAckSchema.parse(
        await emitWithAck(client, CHAT_SEND, payload, ackTimeoutMs),
      );
      if (ack.ok) sent = ack.message;
      else failure = ack.code;
    } catch {
      failure = 'NO_ACK';
    }
    if (sent)
      set({
        outgoing: state.outgoing.filter((each) => each.key !== item.key),
        messages: mergeMessages(state.messages, [sent]),
      });
    else
      set({
        outgoing: state.outgoing.map((each) =>
          each.key === item.key ? { ...each, failure } : each,
        ),
      });
  };

  return {
    getState: () => state,
    listen: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    follow: () => {
      void loadThreads();
      return subscribe(client, CHAT_MESSAGE, chatMessageSchema, {
        onEvent,
        onConnect: () => {
          const openId = state.openId;
          void Promise.all([loadThreads(), openId === null ? null : loadMessages(openId)]).then(
            () => {
              set({ stale: false });
            },
          );
        },
        onDisconnect: () => {
          set({ stale: true });
        },
      });
    },
    open: (threadId: string) => {
      set({
        openId: threadId,
        arrived: null,
        loading: true,
        failed: false,
        threads: state.threads.map((thread) =>
          !staff || thread.id === threadId ? { ...thread, unread: false } : thread,
        ),
      });
      void loadMessages(threadId);
    },
    close: () => {
      set({ openId: null, arrived: null });
    },
    reload: () => loadThreads(),
    loadMore: () => (state.more === null ? Promise.resolve() : loadThreads(state.more)),
    send: (body: string) => {
      if (state.openId === null || body.trim() === '') return;
      const item: Outgoing = { key: nextKey, threadId: state.openId, body, failure: null };
      nextKey += 1;
      set({ outgoing: [...state.outgoing, item] });
      void deliver(item);
    },
    retry: (key: number) => {
      const item = state.outgoing.find((each) => each.key === key);
      if (item?.failure == null) return;
      const again = { ...item, failure: null };
      set({ outgoing: state.outgoing.map((each) => (each.key === key ? again : each)) });
      void deliver(again);
    },
  };
}

export type Chat = ReturnType<typeof createChat>;
