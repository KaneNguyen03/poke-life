import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Stepper } from './Stepper.js';

function renderStepper(count: number, max: number) {
  const html = renderToStaticMarkup(
    <Stepper
      count={count}
      max={max}
      field="quantity"
      lessLabel="One fewer Miso soup"
      moreLabel="One more Miso soup"
      onLess={() => undefined}
      onMore={() => undefined}
    />,
  );
  const button = (action: string) =>
    new RegExp(`<button[^>]*data-action="${action}"[^>]*>`).exec(html)?.[0] ?? '';
  const state = (action: string) =>
    button(action).includes('disabled=""') ? 'disabled' : 'enabled';
  return { html, button, less: state('decrement'), more: state('increment') };
}

describe('the stepper', () => {
  it('disables − at 1 and + at its maximum', () => {
    expect(
      [renderStepper(1, 3), renderStepper(2, 3), renderStepper(3, 3)].map(({ less, more }) => [
        less,
        more,
      ]),
    ).toEqual([
      ['disabled', 'enabled'],
      ['enabled', 'enabled'],
      ['enabled', 'disabled'],
    ]);
  });

  it('keeps its data-actions, its labels and the count in its data-field', () => {
    const { html, button } = renderStepper(2, 20);
    expect([
      button('decrement').includes('aria-label="One fewer Miso soup"'),
      button('increment').includes('aria-label="One more Miso soup"'),
      /data-field="quantity"[^>]*>([^<]*)</.exec(html)?.[1],
    ]).toEqual([true, true, '2']);
  });
});
