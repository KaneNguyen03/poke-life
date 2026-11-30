import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterAll, describe, expect, it } from 'vitest';
import { clientFor } from '../../shared/api/browser.js';
import { useSlot, useSlotClient } from './session.js';

function SlotProbe() {
  const slot = useSlot();
  const client = useSlotClient();
  return (
    <output>
      {slot}:{client.slot}
    </output>
  );
}

const renderAt = (pathname: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <SlotProbe />
    </MemoryRouter>,
  );

describe('useSlot and useSlotClient', () => {
  afterAll(() => {
    clientFor('customer').close();
    clientFor('admin').close();
  });

  it.each([
    ['/', 'customer'],
    ['/login', 'customer'],
    ['/register', 'customer'],
    ['/admin', 'admin'],
    ['/admin/login', 'admin'],
  ])('on %s take the %s slot from the route', (pathname, slot) => {
    expect(renderAt(pathname)).toBe(`<output>${slot}:${slot}</output>`);
  });
});
