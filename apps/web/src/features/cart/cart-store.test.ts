import { afterEach, describe, expect, it, vi } from 'vitest';
import { MISO_SOUP, PLAN_BOWL, RICE, SALMON } from '../bowl-builder/test-catalog.js';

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
});
