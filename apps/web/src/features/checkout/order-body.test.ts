import { placeOrderBodySchema } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import {
  EDAMAME,
  INGREDIENTS,
  MATCHA_MOCHI,
  MISO_SOUP,
  RICE,
  SALMON,
  SHOYU,
} from '../bowl-builder/test-catalog.js';
import type { CartLine } from '../cart/cart-store.js';
import { checkoutBody, checkoutTotals, type ContactInput } from './order-body.js';

const CATALOG = { ingredients: INGREDIENTS, products: [MISO_SOUP, MATCHA_MOCHI] };

const SAUCE_BOWL = [
  { ingredientId: RICE.id, portions: 1 },
  { ingredientId: SALMON.id, portions: 1 },
  { ingredientId: EDAMAME.id, portions: 1 },
  { ingredientId: SHOYU.id, portions: 1 },
];

const CART: CartLine[] = [
  { kind: 'CUSTOM_BOWL', selection: SAUCE_BOWL, quantity: 2 },
  { kind: 'PRODUCT', productId: MISO_SOUP.id, quantity: 2 },
];

const CONTACT: ContactInput = {
  paymentMethod: 'SIMULATED_CARD',
  contactName: 'Demo guest',
  phone: '0900 000 000',
  address: '1 Demo Street, District 1, Ho Chi Minh City',
  note: '   ',
};

describe('the order body', () => {
  it('sends every cart line, the custom bowl included, with the total the page shows plus the delivery fee [v1:C2]', () => {
    const built = checkoutBody(CART, CATALOG, CONTACT);

    expect(built).toStrictEqual({
      ok: true,
      body: {
        paymentMethod: 'SIMULATED_CARD',
        contactName: 'Demo guest',
        phone: '0900000000',
        address: '1 Demo Street, District 1, Ho Chi Minh City',
        lines: [
          {
            kind: 'CUSTOM_BOWL',
            selection: [
              { ingredientId: '00000000-0000-4000-8000-000000000001', portions: 1 },
              { ingredientId: '00000000-0000-4000-8000-000000000002', portions: 1 },
              { ingredientId: '00000000-0000-4000-8000-000000000003', portions: 1 },
              { ingredientId: '00000000-0000-4000-8000-000000000004', portions: 1 },
            ],
            quantity: 2,
          },
          { kind: 'PRODUCT', productId: '00000000-0000-4000-8000-000000000101', quantity: 2 },
        ],
        expectedTotalVnd: 265000,
      },
    });
    expect(built.ok && placeOrderBodySchema.safeParse(built.body).success).toBe(true);
  });

  it('shows subtotal, fee, total and kcal for the cart', () => {
    expect(checkoutTotals(CART, CATALOG)).toEqual({
      wholeCart: true,
      subtotalVnd: 250000,
      deliveryFeeVnd: 15000,
      totalVnd: 265000,
      totalKcal: 1130,
    });
  });

  it('keeps a note once trimmed', () => {
    const built = checkoutBody(CART, CATALOG, { ...CONTACT, note: '  No onion  ' });
    expect(built.ok && built.body.note).toBe('No onion');
  });

  it('refuses a cart with a line that does not quote, and sends nothing without it', () => {
    const cart: CartLine[] = [
      ...CART,
      { kind: 'PRODUCT', productId: MATCHA_MOCHI.id, quantity: 1 },
    ];
    expect(checkoutTotals(cart, CATALOG).wholeCart).toBe(false);
    expect(checkoutBody(cart, CATALOG, CONTACT)).toEqual({ ok: false, issues: ['lines'] });
  });

  it('names each contact field the contract or the VN phone rule refuses', () => {
    const built = checkoutBody(CART, CATALOG, {
      paymentMethod: 'PAYPAL',
      contactName: ' ',
      phone: '0123 456 789',
      address: '',
      note: 'x'.repeat(501),
    });
    expect(built.ok ? [] : built.issues.toSorted()).toEqual([
      'address',
      'contactName',
      'note',
      'paymentMethod',
      'phone',
    ]);
  });
});
