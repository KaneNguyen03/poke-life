import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../shared/i18n/i18n.js';
import type { Locale } from '../shared/i18n/messages.js';
import { Shell } from './Shell.js';

vi.mock('./Header.js', () => ({ Header: () => <header /> }));
vi.mock('../features/chat/ChatDrawer.js', () => ({ ChatDrawer: () => <div data-chat-drawer /> }));

function renderShell(locale: Locale) {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <Shell />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('the shell footer', () => {
  it.each([
    ['en', 'Dish photos are AI-generated.'],
    ['vi', 'Ảnh món ăn được tạo bằng AI.'],
  ] as const)('says in %s, right after the one main, "%s"', (locale, credits) => {
    const html = renderShell(locale);
    expect(html.match(/<main[ >]/g)).toHaveLength(1);
    expect(/<\/main><footer[^>]*>([^<]*)<\/footer>/.exec(html)?.[1]).toBe(credits);
  });

  it('mounts the chat drawer beside the one main, not inside it', () => {
    const html = renderShell('en');
    expect(/<main[ >].*<\/main>/s.exec(html)?.[0]).not.toContain('data-chat-drawer');
    expect(html).toMatch(
      /<\/main><footer[^>]*>[^<]*<\/footer><div data-chat-drawer="true"><\/div><\/div>$/,
    );
  });

  it('sets the credits in muted --text-xs', () => {
    expect(/<footer class="([^"]*)"/.exec(renderShell('en'))?.[1]?.split(' ')).toEqual(
      expect.arrayContaining(['text-xs', 'text-muted']),
    );
  });
});
