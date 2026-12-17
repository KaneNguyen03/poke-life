import type { OrderEventView } from '@poke-life/contracts';
import { useEffect, useState } from 'react';
import { formatDateTime } from '../i18n/format.js';
import { useI18n } from '../i18n/i18n.js';
import { iconClass } from './Icon.js';

export function oldestFirst(events: readonly OrderEventView[]): OrderEventView[] {
  return events.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export function eventKey(event: OrderEventView): string {
  return `${event.at}:${event.to}`;
}

function arrivedEvent(
  before: readonly OrderEventView[],
  after: readonly OrderEventView[],
): string | null {
  const known = new Set(before.map(eventKey));
  const added = oldestFirst(after).findLast((event) => !known.has(eventKey(event)));
  return added ? eventKey(added) : null;
}

export interface ArrivedState {
  seen: readonly OrderEventView[];
  arrived: string | null;
}

export function afterUpdate(state: ArrivedState, events: readonly OrderEventView[]): ArrivedState {
  if (state.seen === events) return state;
  return { seen: events, arrived: arrivedEvent(state.seen, events) ?? state.arrived };
}

export function useArrivedEvent(events: readonly OrderEventView[]): string | null {
  const [state, setState] = useState<ArrivedState>({ seen: events, arrived: null });
  const next = afterUpdate(state, events);
  if (next !== state) setState(next);
  return next.arrived;
}

export const ARRIVED_FADE =
  'motion-safe:bg-transparent motion-safe:transition-colors motion-safe:delay-(--duration-highlight-hold) motion-safe:duration-(--duration-highlight) motion-safe:ease-(--ease-in-out)';

function useFadeAfterMount(active: boolean): boolean {
  const [fading, setFading] = useState(false);
  useEffect(() => {
    if (!active) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        setFading(true);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [active]);
  return fading;
}

function TimelineEvent({ event, arrived }: { event: OrderEventView; arrived: boolean }) {
  const { t, locale } = useI18n();
  const fading = useFadeAfterMount(arrived);
  const cancelled = event.to === 'CANCELLED';
  const marker = cancelled ? 'x' : arrived ? 'ring' : 'check';
  return (
    <li
      data-status={event.to}
      data-arrived={arrived ? '' : undefined}
      className={`relative -mx-3 grid grid-cols-[2rem_minmax(0,1fr)] gap-3.5 rounded-md px-3 py-2.5 not-last:after:absolute not-last:after:top-11.5 not-last:after:-bottom-1.5 not-last:after:left-6.75 not-last:after:w-0.5 not-last:after:rounded-full not-last:after:bg-brand ${arrived ? `bg-highlight ${fading ? ARRIVED_FADE : ''}` : ''}`}
    >
      <span
        aria-hidden="true"
        className={`${iconClass(marker)} grid size-8 place-items-center rounded-full text-on-brand before:size-4.5 ${cancelled ? 'bg-danger' : 'bg-brand'} ${arrived && !cancelled ? 'ring-4 ring-brand-soft' : ''}`}
      />
      <div className="min-w-0 pt-1 wrap-break-word">
        <p>
          <strong data-field="event-status">{t(`order.status.${event.to}`)}</strong>{' '}
          <span data-field="event-by" className="text-muted">
            {t(`order.by.${event.by}`)}
          </span>
        </p>
        {event.reason ? (
          <p data-field="event-reason">{t('order.reason', { reason: event.reason })}</p>
        ) : null}
        <time
          data-field="event-at"
          dateTime={event.at}
          className="mt-0.5 block text-sm text-muted tabular-nums"
        >
          {formatDateTime(event.at, locale)}
        </time>
      </div>
    </li>
  );
}

export function StatusTimeline({
  events,
  arrived,
}: {
  events: readonly OrderEventView[];
  arrived: string | null;
}) {
  return (
    <ol data-testid="timeline">
      {oldestFirst(events).map((event) => (
        <TimelineEvent key={eventKey(event)} event={event} arrived={arrived === eventKey(event)} />
      ))}
    </ol>
  );
}
