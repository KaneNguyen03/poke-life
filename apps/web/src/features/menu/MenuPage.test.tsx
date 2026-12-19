import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { menuQuery, MenuPage } from './MenuPage.js';

const api = vi.hoisted(() => ({
  answers: [] as (() => Promise<unknown>)[],
  calls: [] as string[][],
}));

const visitor = vi.hoisted((): { session: SessionState } => ({
  session: { status: 'signed-out' },
}));

vi.mock('../../shared/api/browser.js', () => ({
  clientFor: () => ({
    slot: 'customer',
    getState: () => visitor.session,
    publicGet: async (path: string, parser: { parse(value: unknown): unknown }) => {
      api.calls.push(['publicGet', path]);
      const answer = api.answers.shift();
      if (!answer) throw new Error('no answer queued');
      return parser.parse(await answer());
    },
    request: (path: string) => {
      api.calls.push(['request', path]);
      return Promise.reject(new Error('signed out'));
    },
  }),
}));

vi.mock('../auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: (client: ApiClient) => client.getState(),
}));

const product = (
  slug: string,
  kind: string,
  priceVnd: number,
  kcal: number,
  isAvailable = true,
) => ({
  id: `00000000-0000-4000-8000-${String(priceVnd).padStart(12, '0')}`,
  slug,
  kind,
  nameEn: slug,
  nameVi: slug,
  descEn: `${slug} description`,
  descVi: `${slug} mô tả`,
  priceVnd,
  kcal,
  imageUrl: null,
  isAvailable,
  recipe: [],
});

const PRODUCTS_BY_SLUG = [
  product('classic-salmon', 'SIGNATURE_BOWL', 159000, 843),
  product('garden-tofu', 'SIGNATURE_BOWL', 119000, 508),
  product('matcha-mochi', 'SIDE', 35000, 160, false),
  product('miso-soup', 'SIDE', 25000, 40),
];

const loads = (body: unknown) => () => Promise.resolve(body);
const fails = () => Promise.reject(new ApiError(503, 'UNAVAILABLE'));

const solidActions = (html: string) =>
  [...html.matchAll(/<(?:a|button) [^>]*class="([^"]*)"/g)].filter(([, classes = '']) =>
    classes.split(' ').includes('bg-brand'),
  ).length;

function renderMenu(queryClient: QueryClient, locale: Locale = 'en') {
  const html = renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <MenuPage />
        </QueryClientProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
  const sections = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2><ul[^>]*>(.*?)<\/ul>/g)].map(
    ([, title, list]) => [
      title,
      [...(list ?? '').matchAll(/data-slug="([^"]+)"/g)].map((m) => m[1]),
    ],
  );
  const alert = /role="alert"[^>]*>([^<]*)</.exec(html)?.[1] ?? null;
  const status = /role="status"[^>]*>([^<]*)</.exec(html)?.[1] ?? null;
  return { html, sections, alert, status };
}

describe('MenuPage', () => {
  let queryClient: QueryClient;
  const menu = () => menuQuery(clientFor('customer'));

  beforeEach(() => {
    api.answers.length = 0;
    api.calls.length = 0;
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryOnMount: false, refetchOnMount: false } },
    });
  });

  it('fetches the menu with the public GET, which needs no session', async () => {
    api.answers.push(loads(PRODUCTS_BY_SLUG));
    await queryClient.query(menu());
    expect(api.calls).toEqual([['publicGet', '/products']]);
  });

  it('lists signature bowls, then sides, and keeps an unavailable side on the menu', async () => {
    api.answers.push(loads(PRODUCTS_BY_SLUG));
    await queryClient.query(menu());
    const { sections, html, alert } = renderMenu(queryClient);

    expect(sections).toEqual([
      ['Signature bowls', ['classic-salmon', 'garden-tofu']],
      ['Sides', ['matcha-mochi', 'miso-soup']],
    ]);
    expect(html).toContain('data-slug="matcha-mochi" data-available="false"');
    expect(alert).toBeNull();
  });

  it('keeps the loaded menu when a background refetch fails', async () => {
    api.answers.push(loads(PRODUCTS_BY_SLUG), fails);
    await queryClient.query(menu());
    await queryClient.query(menu()).catch(() => undefined);
    expect(queryClient.getQueryState(['products'])?.status).toBe('error');

    const { sections, alert } = renderMenu(queryClient);

    expect(sections.flatMap(([, slugs]) => slugs)).toHaveLength(4);
    expect(alert).toBeNull();
  });

  it('shows the error only when no menu has loaded', async () => {
    api.answers.push(fails);
    await queryClient.query(menu()).catch(() => undefined);

    const { sections, alert } = renderMenu(queryClient);

    expect(sections).toEqual([]);
    expect(alert).toBe('Something went wrong. Try again.');
  });

  it('links the build-your-own banner to /build and leads with the salmon hero photo, loaded first', () => {
    const { html } = renderMenu(queryClient);
    const hero = /<img [^>]*>/.exec(html)?.[0] ?? '';
    const banner = /<section [^>]*bg-brand-soft[^>]*>(.*?)<\/section>/s.exec(html)?.[1] ?? '';
    expect({
      banner: /<a [^>]*href="\/build"[^>]*>([^<]*)<\/a>/.exec(banner)?.[1],
      heroAlt: /alt="([^"]*)"/.exec(hero)?.[1],
      heroFirst: hero.includes('fetchPriority="high"'),
    }).toEqual({
      banner: 'Build a bowl',
      heroAlt: 'Salmon poke bowl, from above',
      heroFirst: true,
    });
  });

  it("describes the hero's photo, not a catalog product, in English and Vietnamese", () => {
    const heroAlt = (locale: Locale) =>
      /<img [^>]*alt="([^"]*)"/.exec(renderMenu(queryClient, locale).html)?.[1];
    expect([heroAlt('en'), heroAlt('vi')]).toEqual([
      'Salmon poke bowl, from above',
      'Bát cá hồi, nhìn từ trên xuống',
    ]);
  });

  it('keeps one solid brand action: "Try the demo" when signed out, none once a demo runs', async () => {
    api.answers.push(loads(PRODUCTS_BY_SLUG));
    await queryClient.query(menu());
    const signedOut = renderMenu(queryClient).html;
    visitor.session = {
      status: 'signed-in',
      user: {
        id: '00000000-0000-4000-8000-000000000003',
        email: 'guest-1@sandbox.invalid',
        name: 'Demo guest',
        phone: null,
        role: 'CUSTOMER',
        locale: 'en',
        sandboxId: '00000000-0000-4000-8000-000000000502',
      },
    };
    const demoRunning = renderMenu(queryClient).html;
    visitor.session = { status: 'signed-out' };

    expect([solidActions(signedOut), solidActions(demoRunning)]).toEqual([1, 0]);
  });

  it('holds the screen’s height under the loading line, so the footer does not jump when the menu arrives', () => {
    const { html } = renderMenu(queryClient);
    const line = /<p role="status" class="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(line.split(' ')).toContain('min-h-svh');
  });

  it('shows the loading text before the first answer', () => {
    const { sections, status, alert } = renderMenu(queryClient);
    expect([sections, status, alert]).toEqual([[], 'Loading the menu…', null]);
  });
});
