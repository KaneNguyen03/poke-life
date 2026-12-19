import type { OrderUpdated, OrderView } from '@poke-life/contracts';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/api/api-error.js';
import type { ApiClient } from '../../../shared/api/client.js';
import type { Subscriber } from '../../../shared/realtime/realtime.js';
import { orderView } from '../../checkout/test-orders.js';
import { boardQuery, createBoard } from './board-live.js';

const realtime = vi.hoisted(() => ({
  subscribers: [] as Subscriber<OrderUpdated>[],
}));

vi.mock('../../../shared/realtime/realtime.js', () => ({
  subscribe: (
    _client: unknown,
    _event: string,
    _schema: unknown,
    subscriber: Subscriber<OrderUpdated>,
  ) => {
    realtime.subscribers.push(subscriber);
    return () => undefined;
  },
}));

const VIEWER = '00000000-0000-4000-8000-0000000000a1';
const ARRIVED = orderView({ id: '00000000-0000-4000-8000-000000000911', number: 11 });
const PLACED_PATH = '/admin/orders?status=PLACED';

describe('following the board', () => {
  let paths: string[];
  let bodies: unknown[];
  let answer: (path: string) => Promise<OrderView[]>;
  let queryClient: QueryClient;
  let board: ReturnType<typeof createBoard>;
  let stop: () => void = () => undefined;

  const client = {
    request: (path: string, _parser: unknown, init?: RequestInit) => {
      paths.push(path);
      if (typeof init?.body === 'string') bodies.push(JSON.parse(init.body));
      return answer(path);
    },
  } as Pick<ApiClient, 'request'> as ApiClient;

  const subscriber = () => {
    const [only] = realtime.subscribers;
    if (!only) throw new Error('the board did not subscribe');
    return only;
  };
  const placedFetches = () => paths.filter((path) => path === PLACED_PATH).length;
  const placedColumn = () =>
    queryClient
      .getQueryData(boardQuery(client, VIEWER).queryKey)?.[0]
      ?.map((order) => order.number);

  beforeEach(() => {
    paths = [];
    bodies = [];
    answer = () => Promise.resolve([]);
    realtime.subscribers.splice(0);
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    board = createBoard(client, queryClient, VIEWER);
    board.follow();
  });

  const load = () => {
    stop = new QueryObserver(queryClient, boardQuery(client, VIEWER)).subscribe(() => undefined);
  };

  afterEach(() => {
    stop();
    queryClient.clear();
  });

  it('shows an order whose event arrives while the first load is still in flight', async () => {
    const held = Promise.withResolvers<OrderView[]>();
    answer = (path) => (path === PLACED_PATH ? Promise.resolve([]) : held.promise);
    load();
    await vi.waitFor(() => {
      expect(paths).toHaveLength(5);
    });
    answer = (path) => Promise.resolve(path === PLACED_PATH ? [ARRIVED] : []);
    subscriber().onEvent({ id: ARRIVED.id, status: 'PLACED', at: ARRIVED.createdAt });
    held.resolve([]);
    await vi.waitFor(() => {
      expect(placedColumn()).toEqual([11]);
    });
  });

  it('fetches every column again on each event and on each (re)connection', async () => {
    load();
    await vi.waitFor(() => {
      expect([placedFetches(), queryClient.isFetching()]).toEqual([1, 0]);
    });
    subscriber().onEvent({ id: ARRIVED.id, status: 'PLACED', at: ARRIVED.createdAt });
    await vi.waitFor(() => {
      expect([placedFetches(), queryClient.isFetching()]).toEqual([2, 0]);
    });
    subscriber().onConnect();
    await vi.waitFor(() => {
      expect([placedFetches(), queryClient.isFetching(), paths.length]).toEqual([3, 0, 15]);
    });
  });

  it('starts up to date, and says it may be out of date once its socket reports it is down', () => {
    const atStart = board.getState().socketDown;
    subscriber().onDisconnect?.();
    expect([atStart, board.getState().socketDown]).toEqual([false, true]);
  });

  it('says the board may be out of date after a failed fetch while its socket is up, until a good fetch', async () => {
    load();
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });
    const loaded = board.isStale();
    answer = () => Promise.reject(new ApiError(429, 'RATE_LIMITED'));
    subscriber().onEvent({ id: ARRIVED.id, status: 'PLACED', at: ARRIVED.createdAt });
    await vi.waitFor(() => {
      expect([placedFetches(), queryClient.isFetching()]).toEqual([2, 0]);
    });
    const afterFailure = [board.isStale(), board.getState().socketDown];
    answer = () => Promise.resolve([]);
    subscriber().onEvent({ id: ARRIVED.id, status: 'PLACED', at: ARRIVED.createdAt });
    await vi.waitFor(() => {
      expect([placedFetches(), queryClient.isFetching()]).toEqual([3, 0]);
    });
    expect([loaded, afterFailure, board.isStale()]).toEqual([false, [true, false], false]);
  });

  it('says the board may be out of date from a dropped socket until a fetch after the reconnection', async () => {
    load();
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });
    subscriber().onDisconnect?.();
    const whileDown = board.getState().socketDown;
    subscriber().onConnect();
    const beforeTheFetch = board.getState().socketDown;
    await vi.waitFor(() => {
      expect([placedFetches(), board.getState().socketDown]).toEqual([2, false]);
    });
    expect([whileDown, beforeTheFetch]).toEqual([true, true]);
  });

  it("keeps a refused move's message under its order's id, also after the refetch moved it", async () => {
    load();
    const refusals = [
      new ApiError(409, 'ORDER_INVALID_TRANSITION'),
      new ApiError(409, 'ORDER_CONFLICT'),
      new ApiError(500, 'INTERNAL'),
    ];
    const seen: unknown[] = [];
    for (const refusal of refusals) {
      answer = (path) =>
        path.endsWith('/transition') ? Promise.reject(refusal) : Promise.resolve([]);
      await board.move(ARRIVED, 'PREPARING');
      seen.push(board.getState().failures[ARRIVED.id]);
    }
    expect(seen).toEqual([
      'admin.orders.movedMeanwhile',
      'admin.orders.movedMeanwhile',
      'errors.generic',
    ]);
    expect(placedFetches()).toBe(4);
  });

  it('aims focus at the moved order after a move that went through, and not after a refused one', async () => {
    load();
    answer = (path) =>
      path.endsWith('/transition')
        ? Promise.reject(new ApiError(409, 'ORDER_CONFLICT'))
        : Promise.resolve([]);
    await board.move(ARRIVED, 'PREPARING');
    const afterRefusal = board.getState().focus;
    answer = () => Promise.resolve([]);
    await board.move(ARRIVED, 'PREPARING');
    const afterMove = board.getState().focus;
    board.focused();
    expect([afterRefusal, afterMove, board.getState().focus]).toEqual([null, ARRIVED.id, null]);
  });

  it('posts a move once with its reason, sends nothing for a second press while it is in flight, and frees the card after', async () => {
    load();
    const held = Promise.withResolvers<OrderView[]>();
    answer = (path) => (path.endsWith('/transition') ? held.promise : Promise.resolve([]));
    const first = board.move(ARRIVED, 'CANCELLED', 'The rider fell ill');
    const second = board.move(ARRIVED, 'CANCELLED', 'The rider fell ill');
    const whileInFlight = board.getState().moving;
    held.resolve([]);
    await Promise.all([first, second]);
    expect({
      posted: paths.filter((path) => path.endsWith('/transition')),
      bodies,
      whileInFlight,
      after: board.getState().moving,
    }).toEqual({
      posted: [`/admin/orders/${ARRIVED.id}/transition`],
      bodies: [{ to: 'CANCELLED', reason: 'The rider fell ill' }],
      whileInFlight: [ARRIVED.id],
      after: [],
    });
  });

  it("keys each admin's board apart", () => {
    expect([
      boardQuery(client, 'admin-a').queryKey,
      boardQuery(client, 'admin-b').queryKey,
    ]).toEqual([
      ['admin-orders', 'admin-a'],
      ['admin-orders', 'admin-b'],
    ]);
  });
});
