import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { IngredientDrawing } from './IngredientDrawing.js';

const SEED_SLUGS = [
  'rice',
  'brown-rice',
  'mixed-greens',
  'salmon',
  'tuna',
  'shrimp',
  'tofu',
  'teriyaki-chicken',
  'edamame',
  'avocado',
  'cucumber',
  'mango',
  'seaweed-salad',
  'pickled-ginger',
  'shoyu',
  'spicy-mayo',
  'ponzu',
  'crispy-onion',
  'sesame',
  'tempura-flakes',
];

const SHORT_IDS: Readonly<Partial<Record<string, string>>> = {
  'mixed-greens': 'greens',
  'teriyaki-chicken': 'chicken',
  'seaweed-salad': 'seaweed',
  'pickled-ginger': 'ginger',
  'spicy-mayo': 'mayo',
  'crispy-onion': 'onion',
  'tempura-flakes': 'tempura',
};

const reference = readFileSync(
  new URL('../../../../../docs/design/market-table/drawings.svg', import.meta.url),
  'utf8',
);

function tailwindClass(name: string): string {
  return name === 'f-outline'
    ? 'fill-current'
    : name.replace(/^f-/, 'fill-food-').replace(/^s-/, 'stroke-food-');
}

function referenceShapes(slug: string): string {
  const id = `ing-${SHORT_IDS[slug] ?? slug}`;
  const body = new RegExp(`<symbol id="${id}"[^>]*>(.*?)</symbol>`).exec(reference)?.[1];
  if (body === undefined) throw new Error(`drawings.svg has no ${id}`);
  return body
    .replace(
      /class="([^"]+)"/g,
      (_, names: string) => `class="${names.split(' ').map(tailwindClass).join(' ')}"`,
    )
    .replace(/<(\w+)([^>]*?)\/>/g, '<$1$2></$1>');
}

function render(slug: string, tinted = false) {
  const html = renderToStaticMarkup(<IngredientDrawing slug={slug} tinted={tinted} />);
  return {
    html,
    shapes: /<svg[^>]*>(.*)<\/svg>/s.exec(html)?.[1] ?? '',
    tint: /background:([^;"]+)/.exec(html)?.[1] ?? null,
  };
}

describe('IngredientDrawing', () => {
  it.each(SEED_SLUGS)(
    'draws %s with the shapes of its symbol in the reference drawings.svg, hidden from assistive technology',
    (slug) => {
      const { html, shapes } = render(slug);
      expect(html).toMatch(/^<span aria-hidden="true"/);
      expect(shapes).toBe(referenceShapes(slug));
    },
  );

  it('sits on a round food-plate disc and outlines its shapes at 1.5 px in food-outline, with round joins', () => {
    const { html } = render('salmon');
    expect(/^<span [^>]*class="([^"]*)"/.exec(html)?.[1]?.split(' ')).toEqual(
      expect.arrayContaining(['rounded-full', 'bg-food-plate']),
    );
    const svg = /<svg [^>]*>/.exec(html)?.[0] ?? '';
    expect(/class="([^"]*)"/.exec(svg)?.[1]?.split(' ')).toContain('text-food-outline');
    expect(
      ['stroke="currentColor"', 'stroke-width="1.5"', 'stroke-linejoin="round"'].filter(
        (attribute) => !svg.includes(attribute),
      ),
    ).toEqual([]);
  });

  it('draws the fallback for a slug it does not know, unlike any seed drawing', () => {
    const fallback = render('yuzu-kosho');
    expect(fallback.html).toMatch(/^<span aria-hidden="true"/);
    expect(fallback.shapes).toContain('<path');
    expect(SEED_SLUGS.filter((slug) => render(slug).shapes === fallback.shapes)).toEqual([]);
  });

  it.each(['constructor', 'toString', '__proto__'])(
    'draws the fallback for %s, a slug named like an inherited property',
    (slug) => {
      expect(render(slug, true)).toEqual(render('yuzu-kosho', true));
    },
  );

  it('tints the disc with the food’s main colour, and near-white foods with surface-muted', () => {
    expect(
      ['salmon', 'spicy-mayo', 'rice', 'tofu', 'yuzu-kosho'].map((slug) => render(slug, true).tint),
    ).toEqual([
      'var(--color-food-salmon)',
      'var(--color-food-mayo)',
      'var(--color-surface-muted)',
      'var(--color-surface-muted)',
      'var(--color-surface-muted)',
    ]);
    expect(render('salmon').tint).toBeNull();
  });
});
