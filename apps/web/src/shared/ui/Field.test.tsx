import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Field } from './Field.js';

describe('Field', () => {
  it('marks an error with aria-invalid and links the hint and the message', () => {
    const html = renderToStaticMarkup(
      <Field label="Phone" name="phone" hint="10 digits" error="Enter a phone number." />,
    );
    const describedBy = /aria-describedby="([^"]*)"/.exec(html)?.[1]?.split(' ') ?? [];
    const textOf = (id: string) => new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(html)?.[1];
    expect([html.includes('aria-invalid="true"'), describedBy.map(textOf)]).toEqual([
      true,
      ['10 digits', 'Enter a phone number.'],
    ]);
  });

  it('is not invalid without an error', () => {
    const html = renderToStaticMarkup(<Field label="Phone" name="phone" />);
    expect([html.includes(' aria-invalid='), html.includes(' aria-describedby=')]).toEqual([
      false,
      false,
    ]);
  });
});
