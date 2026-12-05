import type { OrderView } from '@poke-life/contracts';
import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { afterPayRefetch, payStateOf } from './pay-state.js';
import { event, orderView } from './test-orders.js';

const cases: [string, Partial<OrderView>][] = [
  ['payable', { status: 'AWAITING_PAYMENT', paymentStatus: 'PENDING', paymentMethod: 'SIMULATED_CARD', events: [event('AWAITING_PAYMENT', 'system')] }],
  ['paid PLACED', { status: 'PLACED', paymentStatus: 'SUCCEEDED', paymentMethod: 'SIMULATED_CARD', events: [event('PLACED', 'system')] }],
  ['paid PREPARING', { status: 'PREPARING', paymentStatus: 'SUCCEEDED', paymentMethod: 'SIMULATED_CARD', events: [event('PREPARING', 'admin')] }],
  ['declined', { status: 'CANCELLED', paymentStatus: 'FAILED', paymentMethod: 'SIMULATED_CARD', events: [event('CANCELLED', 'system')] }],
  ['expired', { status: 'CANCELLED', paymentStatus: 'VOIDED', paymentMethod: 'SIMULATED_CARD', events: [event('CANCELLED', 'system')] }],
  ['cancelled by owner', { status: 'CANCELLED', paymentStatus: 'VOIDED', paymentMethod: 'SIMULATED_CARD', events: [event('CANCELLED', 'owner')] }],
  ['refunded', { status: 'CANCELLED', paymentStatus: 'REFUNDED', paymentMethod: 'SIMULATED_CARD', events: [event('CANCELLED', 'admin')] }],
  ['cash', { status: 'PLACED', paymentStatus: 'PENDING', paymentMethod: 'CASH_ON_DELIVERY', events: [event('PLACED', 'system')] }],
];

it('prints the whole afterPayRefetch table', () => {
  const rows = (['succeed', 'decline'] as const).flatMap((outcome) =>
    cases.map(([label, facts]) => {
      const order = orderView(facts);
      return `${outcome} | ${label} | state=${payStateOf(order)} | ${JSON.stringify(afterPayRefetch(outcome, order))}`;
    }),
  );
  writeFileSync('<scratch>/logs/afterPayRefetch-table.txt', rows.join('\n') + '\n');
  expect(rows).toHaveLength(16);
});
