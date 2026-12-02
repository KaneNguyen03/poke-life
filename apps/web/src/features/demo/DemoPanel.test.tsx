import type { MeResponse } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SessionState } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { DemoPanel } from './DemoPanel.js';

const USER: MeResponse = {
  id: '00000000-0000-4000-8000-000000000003',
  email: 'guest-1@sandbox.invalid',
  name: 'Demo guest',
  phone: null,
  role: 'CUSTOMER',
  locale: 'en',
  sandboxId: null,
};

const renderPanel = (session: SessionState) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <DemoPanel session={session} />
    </I18nProvider>,
  );

const buttons = (html: string) =>
  [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

describe('DemoPanel', () => {
  it('offers "Open admin view" to a sandbox guest, whose sandboxId is a uuid', () => {
    const guest = { ...USER, sandboxId: '00000000-0000-4000-8000-000000000502' };
    expect(buttons(renderPanel({ status: 'signed-in', user: guest }))).toEqual(['Open admin view']);
  });

  it('offers neither button to a real account, whose sandboxId is null', () => {
    expect(renderPanel({ status: 'signed-in', user: USER })).toBe('');
  });

  it('offers "Try the demo" when signed out, and nothing clickable while the session is unknown', () => {
    expect(buttons(renderPanel({ status: 'signed-out' }))).toEqual(['Try the demo']);
    expect(renderPanel({ status: 'unknown' })).toBe('');
  });
});
