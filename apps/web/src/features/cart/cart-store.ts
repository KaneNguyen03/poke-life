import { MAX_BOWL_SELECTION, MAX_LINE_QUANTITY, MAX_ORDER_LINES } from '@poke-life/contracts';
import type { Selection } from '@poke-life/domain';
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';

export const CART_STORAGE_KEY = 'poke-cart';
const CART_VERSION = 1;

export type CartLine =
  | { kind: 'CUSTOM_BOWL'; selection: Selection[]; quantity: number }
  | { kind: 'PRODUCT'; productId: string; quantity: number };

interface StoredCart {
  lines: CartLine[];
}

interface CartState extends StoredCart {
  addBowl: (selection: readonly Selection[]) => void;
  addProduct: (productId: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
}

export function lineKey(line: CartLine): string {
  if (line.kind === 'PRODUCT') return `product:${line.productId}`;
  return `bowl:${line.selection.map((item) => `${item.ingredientId}*${item.portions}`).join(',')}`;
}

export function cartCount(lines: readonly CartLine[]): number {
  return lines.reduce((count, line) => count + line.quantity, 0);
}

function byIngredientId(a: Selection, b: Selection): number {
  if (a.ingredientId === b.ingredientId) return 0;
  return a.ingredientId < b.ingredientId ? -1 : 1;
}

function sortedSelection(selection: readonly Selection[]): Selection[] {
  return selection
    .map(({ ingredientId, portions }) => ({ ingredientId, portions }))
    .sort(byIngredientId);
}

export const bowlLine = (selection: readonly Selection[]): CartLine => ({
  kind: 'CUSTOM_BOWL',
  selection: sortedSelection(selection),
  quantity: 1,
});

export const productLine = (productId: string): CartLine => ({
  kind: 'PRODUCT',
  productId,
  quantity: 1,
});

export function hasRoomFor(lines: readonly CartLine[], line: CartLine): boolean {
  const key = lineKey(line);
  return lines.length < MAX_ORDER_LINES || lines.some((each) => lineKey(each) === key);
}

function clampQuantity(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity), 1), MAX_LINE_QUANTITY);
}

function withLine(lines: CartLine[], line: CartLine): CartLine[] {
  if (!hasRoomFor(lines, line)) return lines;
  const key = lineKey(line);
  const existing = lines.find((each) => lineKey(each) === key);
  if (!existing) return [...lines, line];
  return lines.map((each) =>
    each === existing ? { ...each, quantity: clampQuantity(each.quantity + line.quantity) } : each,
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isList = (value: unknown): value is readonly unknown[] => Array.isArray(value);

const isCount = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max;

const isId = (value: unknown): value is string => typeof value === 'string' && value !== '';

function storedSelection(value: unknown): Selection[] | null {
  if (!isList(value) || value.length === 0 || value.length > MAX_BOWL_SELECTION) return null;
  const items = value.filter(
    (item): item is Selection =>
      isRecord(item) && isId(item.ingredientId) && isCount(item.portions),
  );
  return items.length === value.length ? sortedSelection(items) : null;
}

function storedLine(value: unknown): CartLine | null {
  if (!isRecord(value)) return null;
  const { kind, productId, selection, quantity } = value;
  if (!isCount(quantity, MAX_LINE_QUANTITY)) return null;
  if (kind === 'PRODUCT') return isId(productId) ? { kind, productId, quantity } : null;
  const items = kind === 'CUSTOM_BOWL' ? storedSelection(selection) : null;
  return items && { kind: 'CUSTOM_BOWL', selection: items, quantity };
}

export function storedLines(value: unknown): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const raw of isRecord(value) && isList(value.lines) ? value.lines : []) {
    const line = storedLine(raw);
    if (!line) continue;
    const key = lineKey(line);
    const existing = merged.get(key);
    if (existing)
      merged.set(key, { ...existing, quantity: clampQuantity(existing.quantity + line.quantity) });
    else if (merged.size < MAX_ORDER_LINES) merged.set(key, line);
  }
  return [...merged.values()];
}

const cartStorage: PersistStorage<StoredCart> = {
  getItem: (name) => {
    try {
      const raw = globalThis.localStorage.getItem(name);
      if (raw === null) return { state: { lines: [] }, version: CART_VERSION };
      const stored: unknown = JSON.parse(raw);
      if (!isRecord(stored) || stored.version !== CART_VERSION) return null;
      return { state: { lines: storedLines(stored.state) }, version: CART_VERSION };
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      globalThis.localStorage.setItem(name, JSON.stringify(value));
    } catch {
      return;
    }
  },
  removeItem: (name) => {
    try {
      globalThis.localStorage.removeItem(name);
    } catch {
      return;
    }
  },
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      addBowl: (selection) => {
        set(({ lines }) => ({ lines: withLine(lines, bowlLine(selection)) }));
      },
      addProduct: (productId) => {
        set(({ lines }) => ({ lines: withLine(lines, productLine(productId)) }));
      },
      setQuantity: (key, quantity) => {
        set(({ lines }) => ({
          lines: lines.map((line) =>
            lineKey(line) === key ? { ...line, quantity: clampQuantity(quantity) } : line,
          ),
        }));
      },
      removeLine: (key) => {
        set(({ lines }) => ({ lines: lines.filter((line) => lineKey(line) !== key) }));
      },
    }),
    {
      name: CART_STORAGE_KEY,
      version: CART_VERSION,
      storage: cartStorage,
      partialize: ({ lines }) => ({ lines }),
    },
  ),
);

function followOtherTabs(): void {
  try {
    window.addEventListener('storage', (event) => {
      if (event.key === CART_STORAGE_KEY || event.key === null) void useCart.persist.rehydrate();
    });
  } catch {
    return;
  }
}

followOtherTabs();
