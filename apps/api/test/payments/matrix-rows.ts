import type { PrismaClient } from '@prisma/client';
import { ACTORS } from '../authz/actors.js';
import type { MatrixRow } from '../authz/matrix.js';
import { MATRIX_PRODUCT_ID } from '../orders/matrix-rows.js';
import { insertOrder } from '../orders/orders-client.js';

const FIXTURES = [
  { id: '00000000-0000-4000-8000-0000000008a1', owner: 'customerA' },
  { id: '00000000-0000-4000-8000-000000000851', owner: 'sandbox1Customer' },
] as const;

export async function seedMatrixPayments(prisma: PrismaClient): Promise<void> {
  for (const { id, owner } of FIXTURES)
    await insertOrder(prisma, {
      id,
      userId: ACTORS[owner].userId,
      sandboxId: ACTORS[owner].sandboxId,
      status: 'AWAITING_PAYMENT',
      productId: MATRIX_PRODUCT_ID,
      payment: { method: 'SIMULATED_CARD', status: 'PENDING' },
    });
}

export const PAYMENT_ROWS: MatrixRow[] = FIXTURES.map(({ id, owner }) => ({
  route: 'POST /payments/:orderId/simulate',
  path: `/payments/${id}/simulate`,
  body: { outcome: 'succeed' },
  expect: {
    anon: 401,
    customerA: 404,
    customerB: 404,
    realAdmin: 404,
    sandbox1Admin: 404,
    sandbox2Admin: 404,
    sandbox1Customer: 404,
    sandbox2Customer: 404,
    [owner]: 200,
  },
  codes: {
    anon: 'UNAUTHENTICATED',
    ...Object.fromEntries(
      Object.keys(ACTORS)
        .filter((name) => name !== owner)
        .map((name) => [name, 'NOT_FOUND']),
    ),
  },
}));
