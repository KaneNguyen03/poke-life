import { productSchema } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { ProductCard } from './ProductCard.js';

const CLASSIC_SALMON = productSchema.parse({
  id: '00000000-0000-4000-8000-000000000101',
  slug: 'classic-salmon',
  kind: 'SIGNATURE_BOWL',
  nameEn: 'Classic Salmon',
  nameVi: 'Cá hồi truyền thống',
  descEn: 'Salmon on sushi rice with edamame, cucumber, avocado and shoyu.',
  descVi: 'Cá hồi trên cơm sushi với đậu nành Nhật, dưa leo, bơ và nước tương.',
  priceVnd: 159000,
  kcal: 843,
  imageUrl: null,
  isAvailable: true,
  recipe: [],
});

function renderCard(locale: Locale, product = CLASSIC_SALMON) {
  const html = renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <ProductCard product={product} />
    </I18nProvider>,
  );
  const field = (name: string) => new RegExp(`data-field="${name}"[^>]*>([^<]*)<`).exec(html)?.[1];
  return { name: field('name'), kcal: field('kcal'), price: field('price'), html };
}

describe('ProductCard', () => {
  it('dims only the photo of an unavailable product, so its name, price and word keep full strength', () => {
    const { html } = renderCard('en', { ...CLASSIC_SALMON, isAvailable: false });
    const card = /<article [^>]*class="([^"]*)"/.exec(html)?.[1] ?? '';
    const photo = /<div class="([^"]*)"><span [^>]*class="[^"]*rounded-full/.exec(html)?.[1] ?? '';
    expect([
      card.split(' ').includes('opacity-60'),
      photo.split(' ').includes('opacity-60'),
    ]).toEqual([false, true]);
  });

  it('renders kcal and ₫ from the contract in English', () => {
    expect(renderCard('en')).toMatchObject({
      name: 'Classic Salmon',
      kcal: '843 kcal',
      price: '159,000 ₫',
    });
  });

  it('renders nameVi and the Vietnamese price in Vietnamese', () => {
    expect(renderCard('vi')).toMatchObject({
      name: 'Cá hồi truyền thống',
      kcal: '843 kcal',
      price: '159.000 ₫',
    });
  });

  it('offers an enabled Add to cart on an available product', () => {
    const button = /<button[^>]*data-action="add-to-cart"[^>]*>([^<]*)</.exec(
      renderCard('en').html,
    );
    expect(button?.[1]).toBe('Add to cart');
    expect(button?.[0]).not.toContain('disabled=""');
  });

  it('names the product in the Add to cart label, in Vietnamese in vi', () => {
    const label = /<button[^>]*data-action="add-to-cart"[^>]*aria-label="([^"]*)"/.exec(
      renderCard('vi').html,
    )?.[1];
    expect(label).toBe('Thêm vào giỏ: Cá hồi truyền thống');
  });

  it.each([
    [
      'a bowl',
      { ...CLASSIC_SALMON, imageUrl: '/images/products/classic-salmon-1024.webp' },
      'Classic Salmon poke bowl, from above',
      '--size:232px;--size-wide:240px;--bowl:0.73',
    ],
    [
      'a side',
      {
        ...CLASSIC_SALMON,
        kind: 'SIDE' as const,
        slug: 'miso-soup',
        nameEn: 'Miso soup',
        imageUrl: '/images/products/miso-soup-1024.webp',
      },
      'Miso soup, from above',
      '--size:104px;--size-wide:132px;--bowl:0.5',
    ],
  ])(
    'shows %s with its photo at its card’s size, named in the alt text',
    (_, product, alt, size) => {
      const { html } = renderCard('en', product);
      expect(/<img [^>]*alt="([^"]*)"/.exec(html)?.[1]).toBe(alt);
      expect(html).toContain(`style="${size}"`);
    },
  );

  it('shows an unavailable product as unavailable instead of hiding it, with no Add to cart', () => {
    const { name, html } = renderCard('en', { ...CLASSIC_SALMON, isAvailable: false });
    expect(name).toBe('Classic Salmon');
    expect(html).toContain('data-available="false"');
    expect(html).toContain('Unavailable');
    expect(html).not.toContain('add-to-cart');
  });
});
