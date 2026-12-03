import type { PrismaClient } from '@prisma/client';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import { ACTORS, SANDBOX_1 } from '../authz/actors.js';
import type { MatrixRow } from '../authz/matrix.js';
import { CONTACT, insertOrder } from './orders-client.js';

export const MATRIX_PRODUCT_ID = '00000000-0000-4000-8000-000000000701';
const order = (suffix: string) => `00000000-0000-4000-8000-0000000007${suffix}`;
const A_READ_ORDER = order('a1');
const A_CANCEL_ORDER = order('a2');
const A_TRANSITION_ORDER = order('a3');
const SANDBOX_1_ORDER = order('51');
const SEED_GUEST_ORDER = order('5e');

export async function seedMatrixOrders(prisma: PrismaClient, seedGuestId: string): Promise<void> {
  const fixtures = [
    { id: A_READ_ORDER, userId: ACTORS.customerA.userId, sandboxId: null },
    { id: A_CANCEL_ORDER, userId: ACTORS.customerA.userId, sandboxId: null },
    { id: A_TRANSITION_ORDER, userId: ACTORS.customerA.userId, sandboxId: null },
    { id: SANDBOX_1_ORDER, userId: ACTORS.sandbox1Customer.userId, sandboxId: SANDBOX_1 },
    { id: SEED_GUEST_ORDER, userId: seedGuestId, sandboxId: SEED_SANDBOX_ID },
  ];
  for (const fixture of fixtures)
    await insertOrder(prisma, { ...fixture, status: 'PLACED', productId: MATRIX_PRODUCT_ID });
}

const signedIn = (status: number) => ({
  customerA: status,
  customerB: status,
  realAdmin: status,
  sandbox1Admin: status,
  sandbox2Admin: status,
  sandbox1Customer: status,
  sandbox2Customer: status,
});
const NOT_FOUND = {
  customerB: 'NOT_FOUND',
  realAdmin: 'NOT_FOUND',
  sandbox1Admin: 'NOT_FOUND',
  sandbox2Admin: 'NOT_FOUND',
  sandbox1Customer: 'NOT_FOUND',
  sandbox2Customer: 'NOT_FOUND',
};
const CUSTOMERS_FORBIDDEN = {
  anon: 'UNAUTHENTICATED',
  customerA: 'FORBIDDEN',
  customerB: 'FORBIDDEN',
  sandbox1Customer: 'FORBIDDEN',
  sandbox2Customer: 'FORBIDDEN',
};
const admins = (realAdmin: number, sandbox1Admin: number, sandbox2Admin: number) => ({
  anon: 401,
  ...signedIn(403),
  realAdmin,
  sandbox1Admin,
  sandbox2Admin,
});
const transition = (orderId: string) => ({
  route: 'POST /admin/orders/:id/transition',
  path: `/admin/orders/${orderId}/transition`,
  body: { to: 'PREPARING' },
});

export const ORDER_ROWS: MatrixRow[] = [
  {
    route: 'POST /orders',
    headers: { 'idempotency-key': '00000000-0000-4000-8000-0000000007ee' },
    body: {
      paymentMethod: 'CASH_ON_DELIVERY',
      ...CONTACT,
      lines: [{ kind: 'PRODUCT', productId: MATRIX_PRODUCT_ID, quantity: 1 }],
      expectedTotalVnd: 115_000,
    },
    expect: { anon: 401, ...signedIn(201) },
    codes: { anon: 'UNAUTHENTICATED' },
  },
  {
    route: 'GET /orders',
    expect: { anon: 401, ...signedIn(200) },
    codes: { anon: 'UNAUTHENTICATED' },
  },
  {
    route: 'GET /orders/:id',
    path: `/orders/${A_READ_ORDER}`,
    expect: { anon: 401, ...signedIn(404), customerA: 200 },
    codes: { anon: 'UNAUTHENTICATED', ...NOT_FOUND },
  },
  {
    route: 'POST /orders/:id/cancel',
    path: `/orders/${A_CANCEL_ORDER}/cancel`,
    expect: { anon: 401, ...signedIn(404), customerA: 200 },
    codes: { anon: 'UNAUTHENTICATED', ...NOT_FOUND },
  },
  {
    route: 'GET /admin/orders',
    expect: admins(200, 200, 200),
    codes: CUSTOMERS_FORBIDDEN,
  },
  {
    ...transition(SANDBOX_1_ORDER),
    expect: admins(200, 409, 404),
    codes: {
      ...CUSTOMERS_FORBIDDEN,
      sandbox1Admin: 'ORDER_INVALID_TRANSITION',
      sandbox2Admin: 'NOT_FOUND',
    },
  },
  {
    ...transition(SEED_GUEST_ORDER),
    expect: admins(200, 403, 403),
    codes: {
      ...CUSTOMERS_FORBIDDEN,
      sandbox1Admin: 'DEMO_READ_ONLY',
      sandbox2Admin: 'DEMO_READ_ONLY',
    },
  },
  {
    ...transition(A_TRANSITION_ORDER),
    expect: admins(200, 404, 404),
    codes: { ...CUSTOMERS_FORBIDDEN, sandbox1Admin: 'NOT_FOUND', sandbox2Admin: 'NOT_FOUND' },
  },
];
