import { orderSchema, type OrderEventView, type OrderView } from '@poke-life/contracts';

export const ORDER_ID = '00000000-0000-4000-8000-000000000901';

export const headingsOfLevelOne = (html: string) =>
  [...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map(([, text = '']) => text);

export const solidActions = (html: string) =>
  [...html.matchAll(/<(?:a|button) [^>]*class="([^"]*)"[^>]*>([^<]*)</g)]
    .filter(([, classes = '']) => classes.split(' ').includes('bg-brand'))
    .map(([, , label = '']) => label);

export const event = (to: OrderEventView['to'], by: OrderEventView['by']): OrderEventView => ({
  from: null,
  to,
  by,
  reason: null,
  at: '2026-12-04T00:00:00.000Z',
});

export const orderView = (fields: Partial<OrderView> = {}): OrderView =>
  orderSchema.parse({
    id: ORDER_ID,
    number: 42,
    status: 'PLACED',
    paymentMethod: 'CASH_ON_DELIVERY',
    paymentStatus: 'PENDING',
    contactName: 'Demo guest',
    phone: '0900000000',
    address: '1 Demo Street, District 1, Ho Chi Minh City',
    note: null,
    subtotalVnd: 100000,
    deliveryFeeVnd: 15000,
    totalVnd: 115000,
    totalKcal: 525,
    createdAt: '2026-12-04T00:00:00.000Z',
    updatedAt: '2026-12-04T00:00:00.000Z',
    lines: [],
    events: [event('PLACED', 'system')],
    ...fields,
  });
