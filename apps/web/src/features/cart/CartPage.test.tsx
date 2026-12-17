import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { ingredientsQuery } from '../bowl-builder/BowlBuilderPage.js';
import {
  INGREDIENTS,
  MATCHA_MOCHI,
  MISO_SOUP,
  PLAN_BOWL,
  SHOYU,
} from '../bowl-builder/test-catalog.js';
import { menuQuery } from '../menu/MenuPage.js';
import { Stepper } from '../../shared/ui/Stepper.js';
import { CartContents, CartView, type Catalog } from './CartPage.js';
import { useCart, type CartLine } from './cart-store.js';

const api = vi.hoisted(() => ({ answers: new Map<string, (() => Promise<unknown>)[]>() }));

vi.mock('../../shared/api/browser.js', () => ({
  clientFor: () => ({
    publicGet: async (path: string, parser: { parse(value: unknown): unknown }) => {
      const answer = api.answers.get(path)?.shift();
      if (!answer) throw new Error(`no answer queued for ${path}`);
      return parser.parse(await answer());
    },
  }),
}));

const CATALOG: Catalog = { ingredients: INGREDIENTS, products: [MISO_SOUP, MATCHA_MOCHI] };
const ARCHIVED_ID = '00000000-0000-4000-8000-000000000099';

async function storedCart(lines: unknown[]) {
  const items = new Map([['poke-cart', JSON.stringify({ state: { lines }, version: 1 })]]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  });
  await useCart.persist.rehydrate();
  return useCart.getState().lines;
}

const steps = (html: string, action: 'decrement' | 'increment') =>
  [...html.matchAll(new RegExp(`<button[^>]*data-action="${action}"[^>]*>`, 'g'))].map(
    ([button]) => (button.includes('disabled=""') ? 'disabled' : 'enabled'),
  );

const solidActions = (html: string) =>
  [...html.matchAll(/<(?:a|button) [^>]*class="([^"]*)"[^>]*>([^<]*)</g)]
    .filter(([, classes = '']) => classes.split(' ').includes('bg-brand'))
    .map(([, , text]) => text);

async function renderCart(lines: unknown[], catalog = CATALOG, locale: Locale = 'en') {
  const html = renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <CartView
        lines={await storedCart(lines)}
        catalog={catalog}
        onQuantity={() => undefined}
        onRemove={() => undefined}
      />
    </I18nProvider>,
  );
  const all = (chunk: string, name: string) =>
    [...chunk.matchAll(new RegExp(`data-field="${name}"[^>]*>([^<]*)<`, 'g'))].map((m) => m[1]);
  const shown = html
    .split('data-testid="cart-line"')
    .slice(1)
    .map((chunk) => ({
      name: all(chunk, 'name')[0],
      kcal: all(chunk, 'kcal')[0] ?? null,
      price: all(chunk, 'price')[0] ?? null,
      ingredients: [...chunk.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]),
      problems: all(chunk, 'problem'),
      removable: chunk.includes('data-action="remove"'),
    }));
  return {
    lines: shown,
    subtotal: /data-testid="cart-subtotal">([^<]*)</.exec(html)?.[1],
    less: steps(html, 'decrement'),
    more: steps(html, 'increment'),
  };
}

const bowlLine = (selection: unknown[], quantity = 1) => ({
  kind: 'CUSTOM_BOWL',
  selection,
  quantity,
});
const productLine = (productId: string, quantity = 1) => ({ kind: 'PRODUCT', productId, quantity });

describe('the cart page', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists a bowl with its portions, kcal per bowl and subtotal, and a side from the products query', async () => {
    const cart = await renderCart([bowlLine(PLAN_BOWL), productLine(MISO_SOUP.id, 2)]);

    expect(cart).toMatchObject({
      lines: [
        {
          name: 'Custom bowl',
          kcal: '705 kcal',
          price: '145,000 ₫',
          ingredients: ['Sushi rice × 1', 'Salmon × 2', 'Edamame × 1', 'Shoyu × 1'],
          problems: [],
          removable: true,
        },
        {
          name: 'Miso soup',
          kcal: '40 kcal',
          price: '50,000 ₫',
          ingredients: [],
          problems: [],
          removable: true,
        },
      ],
      subtotal: '195,000 ₫',
    });
  });

  it('shows a stored line whose ingredient is missing from the catalog as a line to remove, out of the subtotal', async () => {
    const missing = { ingredientId: ARCHIVED_ID, portions: 1 };
    const cart = await renderCart([bowlLine(PLAN_BOWL), bowlLine([...PLAN_BOWL, missing])]);

    expect(cart.lines[1]).toMatchObject({
      kcal: null,
      price: null,
      problems: ['An ingredient is no longer on the menu. Remove it.'],
      removable: true,
    });
    expect(cart.lines[1]?.ingredients).toContain('Ingredient no longer on the menu × 1');
    expect(cart.subtotal).toBe('145,000 ₫');
  });

  it('shows an ingredient made unavailable since as a violation, out of the subtotal', async () => {
    const catalog = {
      ...CATALOG,
      ingredients: INGREDIENTS.map((each) =>
        each.id === SHOYU.id ? { ...each, isAvailable: false } : each,
      ),
    };
    const cart = await renderCart([bowlLine(PLAN_BOWL)], catalog);

    expect(cart.lines[0]?.problems).toEqual(['Shoyu is unavailable. Remove it.']);
    expect(cart.subtotal).toBe('0 ₫');
  });

  it('shows an unavailable or archived product as such, out of the subtotal', async () => {
    const cart = await renderCart([
      productLine(MATCHA_MOCHI.id),
      productLine(ARCHIVED_ID),
      productLine(MISO_SOUP.id),
    ]);

    expect(cart.lines.map(({ name, price, problems }) => [name, price, problems])).toEqual([
      ['Matcha mochi', null, ['This item is unavailable. Remove it.']],
      ['Item no longer on the menu', null, ['This item is no longer on the menu. Remove it.']],
      ['Miso soup', '25,000 ₫', []],
    ]);
    expect(cart.subtotal).toBe('25,000 ₫');
  });

  it('shows the product title, the ingredient list and the violation names in Vietnamese', async () => {
    const catalog = {
      ...CATALOG,
      ingredients: INGREDIENTS.map((each) =>
        each.id === SHOYU.id ? { ...each, isAvailable: false } : each,
      ),
    };
    const cart = await renderCart([bowlLine(PLAN_BOWL), productLine(MISO_SOUP.id)], catalog, 'vi');

    expect(
      cart.lines.map(({ name, ingredients, problems }) => [name, ingredients, problems]),
    ).toEqual([
      [
        'Bát tự chọn',
        ['Cơm sushi × 1', 'Cá hồi × 2', 'Đậu nành Nhật × 1', 'Nước tương shoyu × 1'],
        ['Nước tương shoyu đang tạm hết. Hãy bỏ ra.'],
      ],
      ['Súp miso', [], []],
    ]);
    expect(cart.subtotal).toBe('25.000 ₫');
  });

  it('disables + on a line at 20, and not at 19', async () => {
    const cart = await renderCart([
      productLine(MISO_SOUP.id, 20),
      productLine(MATCHA_MOCHI.id, 19),
    ]);
    expect(cart.more).toEqual(['disabled', 'enabled']);
  });

  it('disables − on a line at 1, and not at 2', async () => {
    const cart = await renderCart([productLine(MISO_SOUP.id, 1), productLine(MATCHA_MOCHI.id, 2)]);
    expect(cart.less).toEqual(['disabled', 'enabled']);
  });
});

describe('the cart page queries', () => {
  let queryClient: QueryClient;
  const answer = (path: string, ...answers: (() => Promise<unknown>)[]) => {
    api.answers.set(path, answers);
  };
  const loads = (body: unknown) => () => Promise.resolve(body);
  const fails = () => Promise.reject(new ApiError(503, 'UNAVAILABLE'));
  const fetchTwice = async (fetch: () => Promise<unknown>) => {
    await fetch().catch(() => undefined);
    await fetch().catch(() => undefined);
  };
  const LINES: CartLine[] = [{ kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 1 }];
  const renderContents = (lines: readonly CartLine[] = LINES) =>
    renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <CartContents lines={lines} />
          </QueryClientProvider>
        </MemoryRouter>
      </I18nProvider>,
    );

  beforeEach(() => {
    api.answers.clear();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryOnMount: false, refetchOnMount: false } },
    });
  });

  it('keeps the cart lines when a background refetch fails', async () => {
    answer('/ingredients', loads(INGREDIENTS), fails);
    answer('/products', loads([MISO_SOUP]), fails);
    await fetchTwice(() => queryClient.query(ingredientsQuery(clientFor('customer'))));
    await fetchTwice(() => queryClient.query(menuQuery(clientFor('customer'))));

    const html = renderContents();

    expect(html).toContain('data-testid="cart-line"');
    expect(html).not.toContain('role="alert"');
  });

  it('waits for the other query while a failed one still has its data', async () => {
    answer('/products', loads([MISO_SOUP]), fails);
    await fetchTwice(() => queryClient.query(menuQuery(clientFor('customer'))));

    expect(renderContents()).toContain('role="status" class="text-muted">Loading prices…<');
  });

  it('links to checkout under the subtotal once the lines show', async () => {
    answer('/ingredients', loads(INGREDIENTS));
    answer('/products', loads([MISO_SOUP]));
    await queryClient.query(ingredientsQuery(clientFor('customer')));
    await queryClient.query(menuQuery(clientFor('customer')));

    expect(renderContents()).toMatch(
      /data-testid="cart-subtotal">[^<]*<\/span><\/p><a [^>]*href="\/checkout"[^>]*>Checkout<\/a>/,
    );
  });

  it('makes "Checkout" the one solid brand action and draws each line’s stepper with the shared Stepper', async () => {
    answer('/ingredients', loads(INGREDIENTS));
    answer('/products', loads([MISO_SOUP]));
    await queryClient.query(ingredientsQuery(clientFor('customer')));
    await queryClient.query(menuQuery(clientFor('customer')));
    const html = renderContents();
    const shared = renderToStaticMarkup(
      <Stepper
        count={1}
        max={20}
        field="quantity"
        lessLabel=""
        moreLabel=""
        onLess={() => undefined}
        onMore={() => undefined}
      />,
    );
    const stepClasses = (markup: string) =>
      ['decrement', 'increment'].map(
        (action) =>
          new RegExp(`<button [^>]*data-action="${action}"[^>]*class="([^"]*)"`).exec(markup)?.[1],
      );
    const solid = solidActions(html);

    expect({ solid, stepper: stepClasses(html) }).toEqual({
      solid: ['Checkout'],
      stepper: stepClasses(shared),
    });
  });

  it('makes "Build a bowl" the one solid brand action of the empty cart', () => {
    expect(solidActions(renderContents([]))).toEqual(['Build a bowl']);
  });

  it('shows the error when a query failed with no data', async () => {
    answer('/products', fails);
    await queryClient.query(menuQuery(clientFor('customer'))).catch(() => undefined);

    expect(renderContents()).toContain(
      'role="alert" class="text-muted">Something went wrong. Try again.<',
    );
  });
});
