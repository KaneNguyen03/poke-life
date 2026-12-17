import type { OrderEventView } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/i18n.js';
import { afterUpdate, ARRIVED_FADE, StatusTimeline, type ArrivedState } from './StatusTimeline.js';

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

const render = (events: OrderEventView[], arrived: string | null) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <StatusTimeline events={events} arrived={arrived} />
    </I18nProvider>,
  );

const marks = (html: string) =>
  [
    ...html.matchAll(/<li data-status="(\w+)"([^>]*)><span aria-hidden="true" class="([^"]*)"/g),
  ].map(([, status = '', attributes = '', marker = '']) => {
    const classes = /class="([^"]*)"/.exec(attributes)?.[1]?.split(' ') ?? [];
    const icon = marker
      .split(' ')
      .find((name) => name.startsWith('icon-') && name !== 'icon-before');
    const fill = marker.split(' ').find((name) => name === 'bg-brand' || name === 'bg-danger');
    return `${status} ${icon ?? 'no icon'} on ${fill ?? 'no fill'}${attributes.includes('data-arrived') ? ' arrived' : ''}${classes.includes('bg-highlight') ? ' highlighted' : ''}`;
  });

describe('the status timeline', () => {
  const update = (...steps: OrderEventView[][]) =>
    steps.reduce<ArrivedState>((state, events) => afterUpdate(state, events), {
      seen: [PLACED],
      arrived: null,
    }).arrived;

  it('marks the event that just arrived, and moves the mark to the next one when the next update comes', () => {
    const first = update([PLACED, PREPARING]);
    const next = update([PLACED, PREPARING], [PLACED, PREPARING, OUT]);

    expect(marks(render([PLACED, PREPARING], first))).toEqual([
      'PLACED icon-check on bg-brand',
      'PREPARING icon-ring on bg-brand arrived highlighted',
    ]);
    expect(marks(render([PLACED, PREPARING, OUT], next))).toEqual([
      'PLACED icon-check on bg-brand',
      'PREPARING icon-check on bg-brand',
      'OUT_FOR_DELIVERY icon-ring on bg-brand arrived highlighted',
    ]);
  });

  it('marks the newest when one update brings two events, and keeps the mark when an update brings none', () => {
    expect([
      update([PLACED, PREPARING, OUT]),
      update([PLACED, PREPARING], [PREPARING, PLACED]),
    ]).toEqual([`${OUT.at}:${OUT.to}`, `${PREPARING.at}:${PREPARING.to}`]);
  });

  it('marks nothing before the first update', () => {
    expect(update()).toBeNull();
    expect(marks(render([PLACED, PREPARING], null))).toEqual([
      'PLACED icon-check on bg-brand',
      'PREPARING icon-check on bg-brand',
    ]);
  });

  it('draws Cancelled with an x on danger, whether it just arrived or not', () => {
    const arrived = update([PLACED, CANCELLED]);
    expect([
      marks(render([PLACED, CANCELLED], arrived)),
      marks(render([PLACED, CANCELLED], null)),
    ]).toEqual([
      ['PLACED icon-check on bg-brand', 'CANCELLED icon-x on bg-danger arrived highlighted'],
      ['PLACED icon-check on bg-brand', 'CANCELLED icon-x on bg-danger'],
    ]);
  });

  it('fades the highlight only without reduced motion, after holding it for --duration-highlight-hold, over --duration-highlight', () => {
    const fade = ARRIVED_FADE.split(' ');
    expect(fade.every((name) => name.startsWith('motion-safe:'))).toBe(true);
    expect(fade).toEqual(
      expect.arrayContaining([
        'motion-safe:bg-transparent',
        'motion-safe:delay-(--duration-highlight-hold)',
        'motion-safe:duration-(--duration-highlight)',
      ]),
    );
  });
});
