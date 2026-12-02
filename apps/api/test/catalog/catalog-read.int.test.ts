import { ingredientSchema, problemSchema, productSchema } from '@poke-life/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import { startCatalogApp, type CatalogClient } from './catalog-client.js';

const SEEDED_PRODUCTS = [
  'classic-salmon',
  'garden-tofu',
  'gyoza',
  'matcha-mochi',
  'miso-soup',
  'salmon-tuna-duo',
  'salted-edamame',
  'spicy-tuna',
  'teriyaki-chicken',
  'tropical-shrimp',
];
const SEEDED_INGREDIENT_COUNT = 20;

describe('public catalog reads on the seeded catalog', () => {
  const schema = useTestSchema();
  let client: CatalogClient;

  beforeAll(async () => {
    client = await startCatalogApp(schema.prisma, { seeded: true });
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('lists the 10 seeded products with kcal and integer prices', async () => {
    const reply = await client.get<unknown[]>('/products');
    expect(reply.status).toBe(200);
    const products = productSchema.array().parse(reply.body);
    expect(products.map((p) => p.slug)).toEqual(SEEDED_PRODUCTS);
    const classic = products.find((p) => p.slug === 'classic-salmon');
    expect(classic).toMatchObject({ kind: 'SIGNATURE_BOWL', kcal: 843, priceVnd: 159_000 });
    expect(classic?.recipe).toHaveLength(7);
    expect(products.find((p) => p.slug === 'miso-soup')).toMatchObject({
      kind: 'SIDE',
      kcal: 40,
      priceVnd: 25_000,
      recipe: [],
    });
    expect(products.find((p) => p.slug === 'garden-tofu')?.kcal).toBe(508);
    expect(products.find((p) => p.slug === 'salmon-tuna-duo')?.kcal).toBe(890);
  });

  it('lists every seeded ingredient with its public fields and no timestamps', async () => {
    const reply = await client.get<Record<string, unknown>[]>('/ingredients');
    expect(reply.status).toBe(200);
    const ingredients = ingredientSchema.array().parse(reply.body);
    expect(ingredients).toHaveLength(SEEDED_INGREDIENT_COUNT);
    expect(ingredients.find((i) => i.slug === 'salmon')).toMatchObject({
      nameEn: 'Salmon',
      nameVi: 'Cá hồi',
      category: 'PROTEIN',
      kcalPerPortion: 180,
      priceVnd: 45_000,
      portionGrams: 100,
      maxPortions: 3,
      tags: ['seafood'],
      isAvailable: true,
    });
  });

  it('answers an unknown product slug with 404 NOT_FOUND problem+json [v1:C3]', async () => {
    const reply = await client.get('/products/no-such-bowl');
    expect(reply.status).toBe(404);
    expect(reply.contentType).toMatch(/^application\/problem\+json/);
    expect(problemSchema.parse(reply.body).code).toBe('NOT_FOUND');
  });

  it('returns the product a slug names', async () => {
    const reply = await client.get('/products/salmon-tuna-duo');
    expect(reply.status).toBe(200);
    expect(productSchema.parse(reply.body)).toMatchObject({ slug: 'salmon-tuna-duo', kcal: 890 });
  });

  it.each(['/products', '/ingredients', '/admin/products', '/admin/ingredients'])(
    'pages %s by slug with limit=2, returning every row once in order',
    async (path) => {
      const token = client.realAdminToken();
      const all = await client.call<{ slug: string }[]>('GET', path, { token });
      const seen: string[] = [];
      let cursor: string | undefined;
      for (;;) {
        const query = `?limit=2${cursor ? `&cursor=${cursor}` : ''}`;
        const page = await client.call<{ slug: string }[]>('GET', `${path}${query}`, { token });
        expect(page.status).toBe(200);
        expect(page.body.length).toBeLessThanOrEqual(2);
        seen.push(...page.body.map((row) => row.slug));
        if (page.body.length < 2) break;
        cursor = page.body.at(-1)?.slug;
      }
      expect(seen).toEqual([...seen].sort());
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen).toEqual(all.body.map((row) => row.slug));
      expect(seen).toHaveLength(path.endsWith('products') ? 10 : SEEDED_INGREDIENT_COUNT);
    },
  );

  it.each(['?limit=0', '?limit=51', '?limit=two', '?cursor=', '?page=2'])(
    'rejects the page query %s with 400 VALIDATION_FAILED',
    async (query) => {
      const reply = await client.get(`/products${query}`);
      expect(reply.status).toBe(400);
      expect(problemSchema.parse(reply.body).code).toBe('VALIDATION_FAILED');
    },
  );
});
