import type { OrderEventView } from '@poke-life/contracts';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/i18n.js';
import { StatusTimeline, useArrivedEvent } from './StatusTimeline.js';

const at = (to: OrderEventView['to'], by: OrderEventView['by'], time: string): OrderEventView => ({
  from: null,
  to,
  by,
  reason: null,
  at: time,
});

const PLACED = at('PLACED', 'system', '2026-12-04T00:00:00.000Z');
const PREPARING = at('PREPARING', 'admin', '2026-12-04T00:05:00.000Z');
const OUT = at('OUT_FOR_DELIVERY', 'admin', '2026-12-04T00:20:00.000Z');
const CANCELLED = at('CANCELLED', 'admin', '2026-12-04T00:25:00.000Z');

function OrderUpdates({ updates }: { updates: OrderEventView[][] }) {
  const [shown, setShown] = useState(0);
  const events = updates[shown] ?? [];
  const arrived = useArrivedEvent(events);
  if (shown < updates.length - 1) setShown(shown + 1);
  return <StatusTimeline events={events} arrived={arrived} />;
}

const renderUpdates = (...updates: OrderEventView[][]) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <OrderUpdates updates={updates} />
    </I18nProvider>,
  );

const rows = (html: string) =>
  [
    ...html.matchAll(/<li data-status="(\w+)"([^>]*)><span aria-hidden="true" class="([^"]*)"/g),
  ].map(([, status = '', attributes = '', marker = '']) => ({
    status,
    arrived: attributes.includes('data-arrived'),
    classes: /class="([^"]*)"/.exec(attributes)?.[1]?.split(' ') ?? [],
    marker: marker.split(' '),
  }));

const marks = (html: string) =>
  rows(html).map(({ status, arrived, classes, marker }) => {
    const icon = marker.find((name) => name.startsWith('icon-') && name !== 'icon-before');
    const fill = marker.find((name) => name === 'bg-brand' || name === 'bg-danger');
    const highlighted = classes.some((name) => name.endsWith('bg-highlight'));
    return `${status} ${icon ?? 'no icon'} on ${fill ?? 'no fill'}${arrived ? ' arrived' : ''}${highlighted ? ' highlighted' : ''}`;
  });

const arrivedRow = (html: string) => rows(html).find((row) => row.arrived)?.classes ?? [];

describe('the status timeline', () => {
  it('marks nothing on the order page’s first render', () => {
    expect(marks(renderUpdates([PLACED, PREPARING]))).toEqual([
      'PLACED icon-check on bg-brand',
      'PREPARING icon-check on bg-brand',
    ]);
  });

  it('marks the event that just arrived when the order is rendered again with one more event, and moves the mark on the next update', () => {
    expect(marks(renderUpdates([PLACED], [PLACED, PREPARING]))).toEqual([
      'PLACED icon-check on bg-brand',
      'PREPARING icon-ring on bg-brand arrived highlighted',
    ]);
    expect(marks(renderUpdates([PLACED], [PLACED, PREPARING], [PLACED, PREPARING, OUT]))).toEqual([
      'PLACED icon-check on bg-brand',
      'PREPARING icon-check on bg-brand',
      'OUT_FOR_DELIVERY icon-ring on bg-brand arrived highlighted',
    ]);
  });

  it('puts the highlight on the arrived row only, so the row the mark left is clear at once', () => {
    const html = renderUpdates([PLACED], [PLACED, PREPARING], [PLACED, PREPARING, OUT]);
    expect(
      rows(html)
        .filter((row) => row.classes.some((name) => name.includes('highlight')))
        .map((row) => row.status),
    ).toEqual(['OUT_FOR_DELIVERY']);
  });

  it('switches the fade on for the arrived row: its highlight layer holds for --duration-highlight-hold, then fades over --duration-highlight', () => {
    expect(arrivedRow(renderUpdates([PLACED], [PLACED, PREPARING]))).toEqual(
      expect.arrayContaining([
        'before:bg-highlight',
        'motion-safe:supports-[transition-behavior:allow-discrete]:starting:before:opacity-100',
        'motion-safe:supports-[transition-behavior:allow-discrete]:before:opacity-0',
        'motion-safe:supports-[transition-behavior:allow-discrete]:before:transition-opacity',
        'motion-safe:supports-[transition-behavior:allow-discrete]:before:delay-(--duration-highlight-hold)',
        'motion-safe:supports-[transition-behavior:allow-discrete]:before:duration-(--duration-highlight)',
      ]),
    );
  });

  it('fades only the layer, never the row’s own colours, so a colour-scheme change repaints the row at once', () => {
    const classes = arrivedRow(renderUpdates([PLACED], [PLACED, PREPARING]));
    expect(
      classes.filter(
        (name) =>
          /transition|duration|delay|ease|highlight|opacity/.test(name) &&
          !name.includes('before:'),
      ),
    ).toEqual([]);
  });

  it('keeps the highlight under reduced motion: only motion-safe classes make it transparent', () => {
    const classes = arrivedRow(renderUpdates([PLACED], [PLACED, PREPARING]));
    expect(
      classes
        .filter((name) => name.endsWith('opacity-0'))
        .every((name) => name.startsWith('motion-safe:')),
    ).toBe(true);
  });

  it('marks the newest when one update brings two events, and keeps the mark when an update brings none', () => {
    const arrived = (html: string) => rows(html).find((row) => row.arrived)?.status;
    expect([
      arrived(renderUpdates([PLACED], [PLACED, PREPARING, OUT])),
      arrived(renderUpdates([PLACED], [PLACED, PREPARING], [PREPARING, PLACED])),
    ]).toEqual(['OUT_FOR_DELIVERY', 'PREPARING']);
  });

  it('draws Cancelled with an x on danger, whether it just arrived or not', () => {
    expect([
      marks(renderUpdates([PLACED], [PLACED, CANCELLED])),
      marks(renderUpdates([PLACED, CANCELLED])),
    ]).toEqual([
      ['PLACED icon-check on bg-brand', 'CANCELLED icon-x on bg-danger arrived highlighted'],
      ['PLACED icon-check on bg-brand', 'CANCELLED icon-x on bg-danger'],
    ]);
  });
});
