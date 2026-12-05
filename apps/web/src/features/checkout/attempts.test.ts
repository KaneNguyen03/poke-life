import type { OrderView, PlaceOrderBody } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { createAttempts, destinationOf, type Outcome } from './attempts.js';
import { orderView } from './test-orders.js';

const KEYS = [
  '00000000-0000-4000-8000-00000000a001',
  '00000000-0000-4000-8000-00000000a002',
  '00000000-0000-4000-8000-00000000a003',
];

const BODY: PlaceOrderBody = {
  paymentMethod: 'CASH_ON_DELIVERY',
  contactName: 'Demo guest',
  phone: '0900000000',
  address: '1 Demo Street, District 1, Ho Chi Minh City',
  lines: [{ kind: 'PRODUCT', productId: '00000000-0000-4000-8000-000000000101', quantity: 2 }],
  expectedTotalVnd: 65000,
};

const TOTALS = { subtotalVnd: 52000, deliveryFeeVnd: 15000, totalVnd: 67000, totalKcal: 80 };
const PLACED = orderView();
const SECOND = orderView({ id: '00000000-0000-4000-8000-000000000902', number: 43 });

type Answer = OrderView | Error;

function fakeClient(...answers: Answer[]) {
  const sent: { key: string; body: PlaceOrderBody }[] = [];
  const keys = [...KEYS];
  const attempts = createAttempts(
    (key, body) => {
      sent.push({ key, body });
      const answer = answers.shift();
      if (!answer) return Promise.reject(new Error('no answer queued'));
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
    () => keys.shift() ?? 'no key left',
  );
  return { attempts, sent };
}

const stale = () => new ApiError(409, 'CART_STALE', TOTALS);
const staleOf = (outcome: Outcome) => {
  if (outcome.kind !== 'stale') throw new Error(`expected CART_STALE, got ${outcome.kind}`);
  return outcome;
};

describe('one idempotency key per checkout attempt', () => {
  it('confirms CART_STALE under the first key, with the server total', async () => {
    const { attempts, sent } = fakeClient(stale(), PLACED);

    const first = staleOf(await attempts.press(BODY));
    const confirmed = await attempts.confirm(first);

    expect(confirmed).toEqual({ kind: 'order', order: PLACED });
    expect(sent).toEqual([
      { key: KEYS[0], body: BODY },
      { key: KEYS[0], body: { ...BODY, expectedTotalVnd: 67000 } },
    ]);
  });

  it('answers a 422 on the confirmation by resending the first body under that key, and shows that order', async () => {
    const replayed = orderView({ totalVnd: 65000 });
    const { attempts, sent } = fakeClient(
      stale(),
      new ApiError(422, 'IDEMPOTENCY_KEY_REUSED'),
      replayed,
    );

    const outcome = await attempts.confirm(staleOf(await attempts.press(BODY)));

    expect(outcome).toEqual({ kind: 'order', order: replayed });
    expect(sent.map(({ key, body }) => [key, body.expectedTotalVnd])).toEqual([
      [KEYS[0], 65000],
      [KEYS[0], 67000],
      [KEYS[0], 65000],
    ]);
  });

  it('takes a new key for the next press once an order came back', async () => {
    const { attempts, sent } = fakeClient(PLACED, SECOND);

    await attempts.press(BODY);
    await attempts.press(BODY);

    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[1]]);
  });

  it('keeps the key after a network failure, also when the form changes before the next press', async () => {
    const changed = { ...BODY, address: '2 Demo Street, District 1, Ho Chi Minh City' };
    const { attempts, sent } = fakeClient(
      new TypeError('Failed to fetch'),
      new TypeError('Failed to fetch'),
      PLACED,
    );

    await attempts.press(BODY);
    await attempts.press(BODY);
    attempts.reset();
    await attempts.press(changed);

    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[0], KEYS[0]]);
  });

  it('takes a new key for a changed form once the outcome is known', async () => {
    const { attempts, sent } = fakeClient(stale(), PLACED);

    await attempts.press(BODY);
    attempts.reset();
    await attempts.press({ ...BODY, address: '2 Demo Street, District 1, Ho Chi Minh City' });

    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[1]]);
  });

  it('lets the late answer of an earlier attempt leave a newer attempt and its key alone', async () => {
    const sent: string[] = [];
    const keys = [...KEYS];
    let refuseFirst: () => void = () => undefined;
    const attempts = createAttempts(
      (key) => {
        sent.push(key);
        if (sent.length === 1)
          return new Promise<OrderView>((_, reject) => {
            refuseFirst = () => {
              reject(new ApiError(409, 'PRODUCT_UNAVAILABLE'));
            };
          });
        if (sent.length === 2) return Promise.reject(new TypeError('Failed to fetch'));
        return Promise.resolve(PLACED);
      },
      () => keys.shift() ?? 'no key left',
    );
    const changed = { ...BODY, address: '2 Demo Street, District 1, Ho Chi Minh City' };

    const first = attempts.press(BODY);
    await attempts.press(changed);
    refuseFirst();
    await first;
    await attempts.press(changed);

    expect(sent).toEqual([KEYS[0], KEYS[1], KEYS[1]]);
  });

  it('does not show a replayed CANCELLED order as placed, and starts a new attempt', async () => {
    const cancelled = orderView({ status: 'CANCELLED', paymentStatus: 'FAILED' });
    const { attempts, sent } = fakeClient(cancelled, PLACED);

    const outcome = await attempts.press(BODY);
    await attempts.press(BODY);

    expect(outcome.kind === 'order' && destinationOf(outcome.order)).toEqual({
      kind: 'cancelled',
    });
    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[1]]);
  });

  it('routes an order by its status, not by the HTTP status', () => {
    const id = '00000000-0000-4000-8000-000000000901';
    expect(
      (['AWAITING_PAYMENT', 'PLACED', 'PREPARING', 'CANCELLED'] as const).map((status) =>
        destinationOf({ id, status }),
      ),
    ).toEqual([
      { kind: 'pay', path: `/pay/${id}` },
      { kind: 'placed', path: `/order-placed/${id}` },
      { kind: 'placed', path: `/order-placed/${id}` },
      { kind: 'cancelled' },
    ]);
  });
});

describe('refusals of POST /orders', () => {
  it.each([
    [409, 'PRODUCT_UNAVAILABLE'],
    [409, 'INGREDIENT_UNAVAILABLE'],
    [400, 'VALIDATION_FAILED'],
  ] as const)(
    '%i %s gives the cart message, not the confirmation, and the next press is a new attempt',
    async (status, code) => {
      const { attempts, sent } = fakeClient(new ApiError(status, code), PLACED);

      const outcome = await attempts.press(BODY);
      await attempts.press(BODY);

      expect(outcome).toEqual({
        kind: 'refused',
        refusal: {
          code,
          message: 'checkout.catalogChanged',
          catalogChanged: true,
          outcomeKnown: true,
        },
      });
      expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[1]]);
    },
  );

  it.each([
    [new ApiError(429, 'RATE_LIMITED'), 'errors.RATE_LIMITED'],
    [ApiError.unauthenticated(), 'errors.UNAUTHENTICATED'],
    [new ApiError(500, 'INTERNAL'), 'errors.generic'],
    [new ApiError(409, 'CART_STALE'), 'errors.generic'],
  ])('maps %s to %s', async (failure, message) => {
    const { attempts } = fakeClient(failure);
    const outcome = await attempts.press(BODY);
    expect(outcome.kind === 'refused' && outcome.refusal.message).toBe(message);
  });
});

type Step = 'ok' | 'commit-then-500' | 'commit-then-502' | 'fail-without-write';

function fakeApi(...steps: Step[]) {
  const stored = new Map<string, { body: string; order: OrderView }>();
  const sent: { key: string; body: PlaceOrderBody }[] = [];
  const keys = [...KEYS];
  const attempts = createAttempts(
    async (key, body) => {
      sent.push({ key, body });
      const step = steps.shift() ?? 'ok';
      const earlier = stored.get(key);
      if (earlier) {
        if (earlier.body !== JSON.stringify(body))
          throw new ApiError(422, 'IDEMPOTENCY_KEY_REUSED');
        return earlier.order;
      }
      if (step === 'fail-without-write') throw new ApiError(500, 'INTERNAL');
      const order = orderView({
        id: `00000000-0000-4000-8000-00000000090${String(stored.size + 1)}`,
        number: stored.size + 1,
        note: body.note ?? null,
      });
      stored.set(key, { body: JSON.stringify(body), order });
      if (step === 'commit-then-500') throw new ApiError(500, 'INTERNAL');
      if (step === 'commit-then-502')
        throw await ApiError.from(
          new Response('<html><body>502 Bad Gateway</body></html>', {
            status: 502,
            headers: { 'content-type': 'text/html' },
          }),
        );
      return order;
    },
    () => keys.shift() ?? 'no key left',
  );
  const orders = () => [...stored.values()].map(({ order }) => order);
  return { attempts, sent, orders };
}

describe('a key ends only when the outcome is known', () => {
  it.each(['commit-then-500', 'commit-then-502'] as const)(
    '%s, then Place order again: the same key, and one order',
    async (step) => {
      const api = fakeApi(step);

      const first = await api.attempts.press(BODY);
      const second = await api.attempts.press(BODY);

      expect(first.kind).toBe('refused');
      expect(api.sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[0]]);
      expect(api.orders()).toHaveLength(1);
      expect(second).toEqual({ kind: 'order', order: api.orders()[0] });
    },
  );

  it('a 5xx, then a changed note, then Place order: the same key, the 422 path, and the first order is shown', async () => {
    const api = fakeApi('commit-then-500');
    const withNote = { ...BODY, note: 'No onion' };

    await api.attempts.press(BODY);
    api.attempts.reset();
    const outcome = await api.attempts.press(withNote);

    expect(api.sent).toEqual([
      { key: KEYS[0], body: BODY },
      { key: KEYS[0], body: withNote },
      { key: KEYS[0], body: BODY },
    ]);
    expect(api.orders()).toHaveLength(1);
    expect(outcome).toEqual({ kind: 'order', order: api.orders()[0] });
    expect(outcome.kind === 'order' && outcome.order.note).toBeNull();
  });

  it('a 5xx when nothing was written: the retry places exactly one order', async () => {
    const api = fakeApi('fail-without-write');

    await api.attempts.press(BODY);
    const outcome = await api.attempts.press(BODY);

    expect(api.sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[0]]);
    expect(api.orders()).toHaveLength(1);
    expect(outcome).toEqual({ kind: 'order', order: api.orders()[0] });
  });

  it('a 4xx refusal after an unknown outcome keeps the key: it proves only that this request wrote nothing', async () => {
    const { attempts, sent } = fakeClient(
      new ApiError(500, 'INTERNAL'),
      new ApiError(429, 'RATE_LIMITED'),
      PLACED,
    );

    await attempts.press(BODY);
    await attempts.press(BODY);
    await attempts.press(BODY);

    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[0], KEYS[0]]);
  });

  it('a 4xx whose body is not a problem (a proxy page) keeps the key', async () => {
    const proxyPage = await ApiError.from(
      new Response('<html><body>403 Forbidden</body></html>', {
        status: 403,
        headers: { 'content-type': 'text/html' },
      }),
    );
    const { attempts, sent } = fakeClient(proxyPage, PLACED);

    const first = await attempts.press(BODY);
    await attempts.press(BODY);

    expect(first.kind === 'refused' && first.refusal.outcomeKnown).toBe(false);
    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[0]]);
  });

  it('a 409 PRODUCT_UNAVAILABLE still ends the attempt', async () => {
    const { attempts, sent } = fakeClient(new ApiError(409, 'PRODUCT_UNAVAILABLE'), PLACED);

    await attempts.press(BODY);
    await attempts.press(BODY);

    expect(sent.map(({ key }) => key)).toEqual([KEYS[0], KEYS[1]]);
  });
});
