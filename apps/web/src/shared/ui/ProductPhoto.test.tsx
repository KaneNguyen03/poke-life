import { readdirSync, statSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/i18n.js';
import type { Locale } from '../i18n/messages.js';
import { ProductPhoto, type PhotoPlace } from './ProductPhoto.js';

const BOWL_RATIOS = {
  'classic-salmon': '0.73',
  'spicy-tuna': '0.66',
  'tropical-shrimp': '0.68',
  'garden-tofu': '0.68',
  'teriyaki-chicken': '0.59',
  'salmon-tuna-duo': '0.58',
  'miso-soup': '0.5',
  'salted-edamame': '0.7',
  gyoza: '0.64',
  'matcha-mochi': '0.55',
};
const PHOTOS = Object.keys(BOWL_RATIOS);
const WIDTHS = ['192', '384', '768', '1024'];
const FOLDER = new URL('../../../public/images/products/', import.meta.url);

const CLASSIC_SALMON = {
  kind: 'SIGNATURE_BOWL',
  nameEn: 'Classic Salmon',
  nameVi: 'Cá hồi truyền thống',
  imageUrl: '/images/products/classic-salmon-1024.webp',
} as const;
const MISO_SOUP = {
  kind: 'SIDE',
  nameEn: 'Miso soup',
  nameVi: 'Súp miso',
  imageUrl: '/images/products/miso-soup-1024.webp',
} as const;

function render({
  product = CLASSIC_SALMON,
  place = 'bowl-card',
  decorative = false,
  locale = 'en',
}: {
  product?: Parameters<typeof ProductPhoto>[0]['product'];
  place?: PhotoPlace;
  decorative?: boolean;
  locale?: Locale;
} = {}) {
  const html = renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <ProductPhoto product={product} place={place} decorative={decorative} />
    </I18nProvider>,
  );
  const img = /<img [^>]*>/.exec(html)?.[0] ?? null;
  const attribute = (name: string) =>
    img === null ? null : (new RegExp(` ${name}="([^"]*)"`, 'i').exec(img)?.[1] ?? null);
  return {
    html,
    img,
    attribute,
    style: /^<span [^>]*style="([^"]*)"/.exec(html)?.[1] ?? null,
  };
}

function classesOf(html: string, tag: string): string[] {
  return (new RegExp(`<${tag} [^>]*class="([^"]*)"`).exec(html)?.[1] ?? '').split(' ');
}

describe('the photo files', () => {
  it('hold the four widths of each of the ten photos and nothing else', () => {
    expect(readdirSync(FOLDER).sort()).toEqual(
      PHOTOS.flatMap((photo) => WIDTHS.map((width) => `${photo}-${width}.webp`)).sort(),
    );
  });

  it.each(PHOTOS)('keeps every file of %s at 200,000 bytes or less', (photo) => {
    const sizes = WIDTHS.map((width) => statSync(new URL(`${photo}-${width}.webp`, FOLDER)).size);
    expect(sizes.filter((size) => size > 200_000)).toEqual([]);
  });
});

describe('ProductPhoto', () => {
  it('lists the four widths of a seeded photo in srcset, and sizes from the circle and the bowl ratio', () => {
    const { attribute, style } = render();
    expect(attribute('src')).toBe('/images/products/classic-salmon-1024.webp');
    expect(attribute('srcset')).toBe(
      '/images/products/classic-salmon-192.webp 192w, /images/products/classic-salmon-384.webp 384w, /images/products/classic-salmon-768.webp 768w, /images/products/classic-salmon-1024.webp 1024w',
    );
    expect(attribute('sizes')).toBe('(min-width: 64rem) 339px, 328px');
    expect(style).toBe('--size:232px;--size-wide:240px;--bowl:0.73');
  });

  it('cuts a round, clipped circle at the phone and the wide diameter, and scales the photo by 1.03 ÷ --bowl', () => {
    const { html } = render();
    expect(classesOf(html, 'span')).toEqual(
      expect.arrayContaining([
        'rounded-full',
        'overflow-hidden',
        'size-(--size)',
        'lg:size-(--size-wide)',
      ]),
    );
    expect(classesOf(html, 'img')).toEqual(
      expect.arrayContaining(['object-cover', '[transform:scale(calc(1.03/var(--bowl)))]']),
    );
  });

  it('shades the circle with --shadow-photo read where it is used, so dark mode gets its 1 px line ring', () => {
    expect(classesOf(render().html, 'span')).toContain('shadow-(--shadow-photo)');
  });

  it.each(Object.entries(BOWL_RATIOS))('sets --bowl to %s’s ratio, %s', (photo, ratio) => {
    const product = { ...CLASSIC_SALMON, imageUrl: `/images/products/${photo}-1024.webp` };
    expect(render({ product }).style).toContain(`--bowl:${ratio}`);
  });

  it.each([
    ['hero', '(min-width: 64rem) 706px, 373px', 'eager', 'high'],
    ['bowl-card', '(min-width: 64rem) 339px, 328px', 'lazy', null],
    ['side-card', '(min-width: 64rem) 187px, 147px', 'lazy', null],
    ['cart-line', '68px', 'lazy', null],
    ['start-from', '40px', 'eager', null],
  ] as const)('sizes the %s photo at %s, loads it %s', (place, sizes, loading, priority) => {
    const { attribute } = render({ place });
    expect({
      sizes: attribute('sizes'),
      loading: attribute('loading'),
      fetchpriority: attribute('fetchpriority'),
      width: attribute('width'),
      height: attribute('height'),
      decoding: attribute('decoding'),
    }).toEqual({
      sizes,
      loading,
      fetchpriority: priority,
      width: '1024',
      height: '1024',
      decoding: 'async',
    });
  });

  it('sizes a side by its own ratio', () => {
    expect(render({ product: MISO_SOUP, place: 'side-card' }).attribute('sizes')).toBe(
      '(min-width: 64rem) 272px, 215px',
    );
  });

  it('sizes Salmon & Tuna Duo’s bowl card at exactly 232 × 1.03 ÷ 0.58 = 412 px on a phone', () => {
    const product = { ...CLASSIC_SALMON, imageUrl: '/images/products/salmon-tuna-duo-1024.webp' };
    expect(render({ product }).attribute('sizes')).toBe('(min-width: 64rem) 427px, 412px');
  });

  it('shows any other URL as its one source with a ratio of 1', () => {
    const product = { ...CLASSIC_SALMON, imageUrl: 'https://cdn.example.com/bowl.jpg' };
    const { attribute, style } = render({ product });
    expect([attribute('src'), attribute('srcset'), attribute('sizes')]).toEqual([
      'https://cdn.example.com/bowl.jpg',
      null,
      null,
    ]);
    expect(style).toContain('--bowl:1');
  });

  it('shows /images/products/constructor-1024.webp, named like an inherited property, as one source with a ratio of 1', () => {
    const imageUrl = '/images/products/constructor-1024.webp';
    const { attribute, style } = render({ product: { ...CLASSIC_SALMON, imageUrl } });
    expect([attribute('src'), attribute('srcset'), attribute('sizes'), style]).toEqual([
      imageUrl,
      null,
      null,
      '--size:232px;--size-wide:240px;--bowl:1',
    ]);
  });

  it('shows the empty circle with the hidden bowl mark, and no image, for a product without one', () => {
    const { html, img } = render({ product: { ...CLASSIC_SALMON, imageUrl: null } });
    expect(img).toBeNull();
    expect(html).toMatch(/<svg viewBox="0 0 40 40" aria-hidden="true"/);
  });

  it.each([
    ['en', CLASSIC_SALMON, 'Classic Salmon poke bowl, from above'],
    ['vi', CLASSIC_SALMON, 'Bát Cá hồi truyền thống, nhìn từ trên xuống'],
    ['en', MISO_SOUP, 'Miso soup, from above'],
    ['vi', MISO_SOUP, 'Súp miso, nhìn từ trên xuống'],
  ] as const)('gives the photo its alt text in %s: %#', (locale, product, alt) => {
    expect(render({ locale, product }).attribute('alt')).toBe(alt);
  });

  it('gives alt="" where the caller marks the photo decorative', () => {
    expect(render({ decorative: true, place: 'start-from' }).attribute('alt')).toBe('');
  });
});
