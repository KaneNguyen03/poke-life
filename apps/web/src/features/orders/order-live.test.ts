import type { OrderUpdated, OrderView } from '@poke-life/contracts';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../shared/api/client.js';
import type { Subscriber } from '../../shared/realtime/realtime.js';
import { event, ORDER_ID, orderView } from '../checkout/test-orders.js';
import { followOrder } from './order-live.js';
import { orderQuery } from './OrderPlacedPage.js';
import { historyQuery } from './OrdersPage.js';

const realtime = vi.hoisted(() => ({
  subscriptions: [] as { event: string; subscriber: Subscriber<OrderUpdated>; open: boolean }[],
}));

vi.mock('../../shared/realtime/realtime.js', () => ({
  subscribe: (
    _client: unknown,
    event: string,
    _schema: unknown,
    subscriber: Subscriber<OrderUpdated>,
  ) => {
    const subscription = { event, subscriber, open: true };
    realtime.subscriptions.push(subscription);
    return () => {
      subscription.open = false;
    };
  },
}));

const VIEWER = '00000000-0000-4000-8000-0000000000a1';
const OTHER_ORDER = '00000000-0000-4000-8000-000000000902';
const PLACED = orderView();
const PREPARING = orderView({
  status: 'PREPARING',
  events: [event('PLACED', 'system'), { ...event('PREPARING', 'admin'), from: 'PLACED' }],
});
const updated = (id: string): OrderUpdated => ({
  id,
  status: 'PREPARING',
  at: '2026-12-04T00:05:00.000Z',
});

describe('following the shown order', () => {
  let answers: Promise<OrderView>[];
  let paths: string[];
  let queryClient: QueryClient;
  let stopObserving: () => void;
  let observer: ReturnType<typeof observe>;
  let stopFollowing: () => void;

  const client = {
    request: (path: string) => {
      paths.push(path);
      return answers.shift() ?? Promise.reject(new Error(`no answer for ${path}`));
    },
  } as Pick<ApiClient, 'request'> as ApiClient;

  const subscription = () => {
    const [only] = realtime.subscriptions;
    if (!only) throw new Error('followOrder did not subscribe');
    return only;
  };
  const orderFetches = () => paths.filter((path) => path === `/orders/${ORDER_ID}`).length;
  const fetchedTimes = (count: number) =>
    vi.waitFor(() => {
      expect([orderFetches(), queryClient.isFetching()]).toEqual([count, 0]);
    });
  const historyKey = historyQuery(client, VIEWER).queryKey;
  const observe = () => new QueryObserver(queryClient, orderQuery(client, VIEWER, ORDER_ID));

  beforeEach(async () => {
    answers = [Promise.resolve(PLACED)];
    paths = [];
    realtime.subscriptions.splice(0);
    queryClient = new QueryClient();
    queryClient.setQueryData(historyKey, { pages: [[PLACED]], pageParams: [undefined] });
    observer = observe();
    stopObserving = observer.subscribe(() => undefined);
    stopFollowing = followOrder(client, queryClient, VIEWER, ORDER_ID);
    await fetchedTimes(1);
  });

  afterEach(() => {
    stopFollowing();
    stopObserving();
    queryClient.clear();
  });

  it('listens to order.updated and stops when the page leaves', () => {
    expect(subscription()).toMatchObject({ event: 'order.updated', open: true });
    stopFollowing();
    expect(subscription().open).toBe(false);
  });

  it('fetches the order again through the page’s own query on an order.updated for it, and marks the history stale', async () => {
    answers.push(Promise.resolve(PREPARING));
    subscription().subscriber.onEvent(updated(ORDER_ID));
    await fetchedTimes(2);
    expect(observer.getCurrentResult().data).toEqual(PREPARING);
    expect(queryClient.getQueryState(historyKey)?.isInvalidated).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.queryKey),
    ).toEqual([historyKey, orderQuery(client, VIEWER, ORDER_ID).queryKey]);
  });

  it('changes nothing for an order.updated of another order', async () => {
    subscription().subscriber.onEvent(updated(OTHER_ORDER));
    await new Promise((resolve) => setTimeout(resolve, 50));
    await fetchedTimes(1);
    expect(observer.getCurrentResult().data).toEqual(PLACED);
    expect(queryClient.getQueryState(historyKey)?.isInvalidated).toBe(false);
  });

  it('fetches again on every connection, whether or not an event was seen', async () => {
    answers.push(Promise.resolve(PLACED), Promise.resolve(PREPARING));
    subscription().subscriber.onConnect();
    await fetchedTimes(2);
    subscription().subscriber.onConnect();
    await fetchedTimes(3);
    expect(observer.getCurrentResult().data).toEqual(PREPARING);
  });

  it.each([
    ['the older answer arrives last', true],
    ['the older answer arrives first', false],
  ])(
    'ends on the server’s newest state when an event arrives during a fetch (%s)',
    async (_case, olderLast) => {
      const older = Promise.withResolvers<OrderView>();
      const newer = Promise.withResolvers<OrderView>();
      answers.push(older.promise, newer.promise);
      void observer.refetch();
      await vi.waitFor(() => {
        expect(orderFetches()).toBe(2);
      });
      subscription().subscriber.onEvent(updated(ORDER_ID));
      await vi.waitFor(() => {
        expect(orderFetches()).toBe(3);
      });
      if (olderLast) {
        newer.resolve(PREPARING);
        await Promise.resolve();
        older.resolve(PLACED);
      } else {
        older.resolve(PLACED);
        await Promise.resolve();
        newer.resolve(PREPARING);
      }
      await fetchedTimes(3);
      expect(observer.getCurrentResult().data).toEqual(PREPARING);
    },
  );

  it('ends on the server’s newest state when the event arrives before the page’s first answer', async () => {
    const viewer = '00000000-0000-4000-8000-0000000000b1';
    const older = Promise.withResolvers<OrderView>();
    answers.push(older.promise, Promise.resolve(PREPARING));
    const first = new QueryObserver(queryClient, orderQuery(client, viewer, ORDER_ID));
    const stopFirst = first.subscribe(() => undefined);
    const stopFollowingFirst = followOrder(client, queryClient, viewer, ORDER_ID);
    await vi.waitFor(() => {
      expect(orderFetches()).toBe(2);
    });
    realtime.subscriptions[1]?.subscriber.onEvent(updated(ORDER_ID));
    await vi.waitFor(() => {
      expect(orderFetches()).toBe(3);
    });
    older.resolve(PLACED);
    await fetchedTimes(3);
    expect(first.getCurrentResult().data).toEqual(PREPARING);
    stopFollowingFirst();
    stopFirst();
  });
});
