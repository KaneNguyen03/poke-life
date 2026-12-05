import { placeOrderBodySchema } from '@poke-life/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MATCHA_MOCHI, MISO_SOUP, PLAN_BOWL, RICE, SALMON } from '../bowl-builder/test-catalog.js';

class RecordingStorage implements Storage {
  readonly items = new Map<string, string>();
  get length(): number {
    return this.items.size;
  }
  clear(): void {
    this.items.clear();
  }
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const denied = () => {
  throw new Error('storage denied');
};
const THROWING_STORAGE = { getItem: denied, setItem: denied, removeItem: denied };

async function openCart(storage: unknown) {
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
  const { useCart } = await import('./cart-store.js');
  return useCart;
}

const storedLinesOf = (storage: RecordingStorage): unknown[] =>
  (JSON.parse(storage.getItem('poke-cart') ?? '{}') as { state: { lines: unknown[] } }).state.lines;

const riceBowl = (portions: number) => [{ ingredientId: RICE.id, portions }];
const bowlLine = (portions: number) => ({
  kind: 'CUSTOM_BOWL',
  selection: riceBowl(portions),
  quantity: 1,
});

function storageEvents() {
  const listeners: ((event: { key: string | null }) => void)[] = [];
  vi.stubGlobal('window', {
    addEventListener: (type: string, listener: (event: { key: string | null }) => void) => {
      if (type === 'storage') listeners.push(listener);
    },
  });
  return (key: string | null) => {
    for (const listener of listeners) listener({ key });
  };
}

const stored = (lines: unknown, version = 1) => {
  const storage = new RecordingStorage();
  storage.setItem('poke-cart', JSON.stringify({ state: { lines }, version }));
  return storage;
};

describe('the cart store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('holds no prices: the plan bowl added twice is one line of quantity 2, ids and portions only', async () => {
    const storage = new RecordingStorage();
    const cart = await openCart(storage);

    cart.getState().addBowl(PLAN_BOWL);
    cart.getState().addBowl(PLAN_BOWL.toReversed());

    expect([...storage.items]).toEqual([
      [
        'poke-cart',
        '{"state":{"lines":[{"kind":"CUSTOM_BOWL","selection":[' +
          '{"ingredientId":"00000000-0000-4000-8000-000000000001","portions":1},' +
          '{"ingredientId":"00000000-0000-4000-8000-000000000002","portions":2},' +
          '{"ingredientId":"00000000-0000-4000-8000-000000000003","portions":1},' +
          '{"ingredientId":"00000000-0000-4000-8000-000000000004","portions":1}' +
          '],"quantity":2}]},"version":1}',
      ],
    ]);
  });

  it('adds a side as a product line, and adding it again raises its quantity', async () => {
    const storage = new RecordingStorage();
    const cart = await openCart(storage);

    cart.getState().addProduct(MISO_SOUP.id);
    cart.getState().addProduct(MISO_SOUP.id);

    expect(storage.getItem('poke-cart')).toBe(
      '{"state":{"lines":[{"kind":"PRODUCT","productId":"00000000-0000-4000-8000-000000000101","quantity":2}]},"version":1}',
    );
  });

  it('keeps a quantity between 1 and 20', async () => {
    const cart = await openCart(new RecordingStorage());
    const { addProduct, setQuantity } = cart.getState();
    for (let i = 0; i < 21; i += 1) addProduct(MISO_SOUP.id);
    const counted = cart.getState().lines[0]?.quantity;
    setQuantity(`product:${MISO_SOUP.id}`, 0);
    const lowest = cart.getState().lines[0]?.quantity;

    expect([counted, lowest]).toEqual([20, 1]);
  });

  it('reads back only well-formed stored lines, without any other field', async () => {
    const bowl = [
      { ingredientId: SALMON.id, portions: 2, priceVnd: 90_000 },
      { ingredientId: RICE.id, portions: 1 },
    ];
    const cart = await openCart(
      stored([
        { kind: 'CUSTOM_BOWL', selection: bowl, quantity: 1, kcal: 600 },
        { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 3, priceVnd: 1 },
        { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 21 },
        { kind: 'PRODUCT', productId: '', quantity: 1 },
        { kind: 'CUSTOM_BOWL', selection: [], quantity: 1 },
        { kind: 'CUSTOM_BOWL', selection: [{ ingredientId: RICE.id, portions: 0 }], quantity: 1 },
        {
          kind: 'CUSTOM_BOWL',
          selection: [
            { ingredientId: SALMON.id, portions: 1 },
            { ingredientId: RICE.id, portions: 0 },
          ],
          quantity: 1,
        },
        {
          kind: 'CUSTOM_BOWL',
          selection: Array.from({ length: 21 }, (_, i) => ({
            ingredientId: `ingredient-${String(i)}`,
            portions: 1,
          })),
          quantity: 1,
        },
        { kind: 'SIDE', productId: MISO_SOUP.id, quantity: 1 },
        'a line',
        null,
      ]),
    );

    expect(cart.getState().lines).toEqual([
      {
        kind: 'CUSTOM_BOWL',
        selection: [
          { ingredientId: RICE.id, portions: 1 },
          { ingredientId: SALMON.id, portions: 2 },
        ],
        quantity: 1,
      },
      { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 3 },
    ]);
  });

  it('ignores a stored cart of another version', async () => {
    const cart = await openCart(
      stored([{ kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 1 }], 0),
    );
    expect(cart.getState().lines).toEqual([]);
  });

  it('loads and adds a line when every storage call throws', async () => {
    const cart = await openCart(THROWING_STORAGE);

    cart.getState().addBowl(PLAN_BOWL);

    expect(cart.persist.hasHydrated()).toBe(true);
    expect(cart.getState().lines).toHaveLength(1);
  });

  it('loads and adds a line where localStorage has no getItem or setItem, as in Node', async () => {
    const cart = await openCart({});

    cart.getState().addProduct(MISO_SOUP.id);

    expect(cart.persist.hasHydrated()).toBe(true);
    expect(cart.getState().lines).toEqual([
      { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 1 },
    ]);
  });

  it('keeps two bowls that differ only in portions as two lines', async () => {
    const cart = await openCart(new RecordingStorage());
    const lighter = PLAN_BOWL.map((item) =>
      item.ingredientId === SALMON.id ? { ...item, portions: 1 } : item,
    );

    cart.getState().addBowl(PLAN_BOWL);
    cart.getState().addBowl(lighter);

    expect(cart.getState().lines).toEqual([
      { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
      { kind: 'CUSTOM_BOWL', selection: lighter, quantity: 1 },
    ]);
  });

  it('removes one line and keeps the others', async () => {
    const cart = await openCart(new RecordingStorage());
    cart.getState().addBowl(PLAN_BOWL);
    cart.getState().addProduct(MISO_SOUP.id);

    cart.getState().removeLine(`product:${MISO_SOUP.id}`);

    expect(cart.getState().lines).toEqual([
      { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
    ]);
  });

  it("takes another tab's write before this tab writes", async () => {
    const listeners: ((event: { key: string | null }) => void)[] = [];
    vi.stubGlobal('window', {
      addEventListener: (type: string, listener: (event: { key: string | null }) => void) => {
        if (type === 'storage') listeners.push(listener);
      },
    });
    const storage = new RecordingStorage();
    const cart = await openCart(storage);
    cart.getState().addProduct(MISO_SOUP.id);

    storage.setItem('poke-cart', '{"state":{"lines":[]},"version":1}');
    for (const listener of listeners) listener({ key: 'poke-cart' });
    cart.getState().addBowl(PLAN_BOWL);

    expect(storedLinesOf(storage)).toEqual([
      { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
    ]);
  });
});

describe('the cart after another tab empties it', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['removes the key', 'poke-cart'],
    ['clears the storage', null],
  ])(
    'is empty when another tab %s, and a later add does not write the old lines back',
    async (_, key) => {
      const fire = storageEvents();
      const storage = stored([{ kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 }]);
      const cart = await openCart(storage);
      const before = cart.getState().lines.length;

      if (key === null) storage.clear();
      else storage.removeItem(key);
      fire(key);
      const after = cart.getState().lines;
      cart.getState().addBowl(PLAN_BOWL);

      expect([before, after]).toEqual([1, []]);
      expect(storedLinesOf(storage)).toEqual([
        { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
      ]);
    },
  );

  it('writes nothing when it rehydrates: the stored value is the other tab’s, byte for byte', async () => {
    const fire = storageEvents();
    const storage = new RecordingStorage();
    const cart = await openCart(storage);
    cart.getState().addProduct(MISO_SOUP.id);
    const otherTab = `{"version":1,"state":{"lines":[{"quantity":1,"productId":"${MATCHA_MOCHI.id}","kind":"PRODUCT"}]}}`;

    storage.setItem('poke-cart', otherTab);
    fire('poke-cart');
    await cart.persist.rehydrate();

    expect(storage.getItem('poke-cart')).toBe(otherTab);
    expect(cart.getState().lines).toEqual([
      { kind: 'PRODUCT', productId: MATCHA_MOCHI.id, quantity: 1 },
    ]);
  });
});

describe('the cart line limit of an order (20 lines)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('refuses a 21st distinct bowl and a 21st product, and still raises a line already in the cart', async () => {
    const storage = new RecordingStorage();
    const cart = await openCart(storage);
    for (let portions = 1; portions <= 20; portions += 1)
      cart.getState().addBowl(riceBowl(portions));

    cart.getState().addBowl(riceBowl(21));
    cart.getState().addProduct(MISO_SOUP.id);
    cart.getState().addBowl(riceBowl(1));

    const lines = storedLinesOf(storage);
    expect(lines).toHaveLength(20);
    expect(lines[0]).toEqual({ ...bowlLine(1), quantity: 2 });
    expect(lines).not.toContainEqual(bowlLine(21));
  });

  it('counts distinct lines, not quantities: one line at quantity 20 leaves room for a second line', async () => {
    const cart = await openCart(new RecordingStorage());
    for (let i = 0; i < 20; i += 1) cart.getState().addProduct(MISO_SOUP.id);

    cart.getState().addBowl(PLAN_BOWL);

    expect(cart.getState().lines).toEqual([
      { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 20 },
      { kind: 'CUSTOM_BOWL', selection: PLAN_BOWL, quantity: 1 },
    ]);
  });

  it('keeps the valid lines stored after a malformed one', async () => {
    const cart = await openCart(
      stored([
        { kind: 'PRODUCT', productId: '', quantity: 1 },
        null,
        { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 },
        bowlLine(1),
      ]),
    );

    expect(cart.getState().lines).toEqual([
      { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 },
      bowlLine(1),
    ]);
  });

  it('loads a stored cart of 25 lines as its first 20', async () => {
    const lines = Array.from({ length: 25 }, (_, i) => bowlLine(i + 1));
    const cart = await openCart(stored(lines));
    expect(cart.getState().lines).toEqual(lines.slice(0, 20));
  });

  it('loads a stored cart of 10,000 lines in under one second', async () => {
    const lines = Array.from({ length: 10_000 }, (_, i) => ({
      kind: 'CUSTOM_BOWL',
      selection: [...PLAN_BOWL.slice(1), { ingredientId: RICE.id, portions: i + 1 }],
      quantity: 1,
    }));
    const storage = stored(lines);

    const started = performance.now();
    const cart = await openCart(storage);
    const elapsed = performance.now() - started;

    expect(cart.getState().lines).toHaveLength(20);
    expect(elapsed).toBeLessThan(1_000);
  });

  it('maps a full cart onto placeOrderBodySchema, which takes 20 lines and refuses 21', async () => {
    const cart = await openCart(new RecordingStorage());
    for (let portions = 1; portions <= 19; portions += 1)
      cart.getState().addBowl(PLAN_BOWL.map((item) => ({ ...item, portions })));
    cart.getState().addProduct(MISO_SOUP.id);
    const body = {
      paymentMethod: 'CASH_ON_DELIVERY',
      contactName: 'Test customer',
      phone: '0901 234 567',
      address: '1 Test street',
      lines: cart.getState().lines,
      expectedTotalVnd: 0,
    };

    expect(body.lines).toHaveLength(20);
    expect(placeOrderBodySchema.safeParse(body).success).toBe(true);
    expect(
      placeOrderBodySchema.safeParse({ ...body, lines: [...body.lines, bowlLine(1)] }).success,
    ).toBe(false);
  });
});
