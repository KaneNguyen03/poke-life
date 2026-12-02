import {
  adminIngredientSchema,
  adminProductSchema,
  problemSchema,
  productSchema,
  type AdminIngredientView,
  type AdminProductView,
} from '@poke-life/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import { startCatalogApp, type CatalogClient } from './catalog-client.js';

const UNKNOWN_ID = '00000000-0000-4000-8000-00000000dead';

const newIngredient = (slug: string) => ({
  slug,
  nameEn: 'Test ingredient',
  nameVi: 'Nguyên liệu thử',
  category: 'TOPPING',
  kcalPerPortion: 30,
  priceVnd: 7_000,
  portionGrams: 40,
});

const newSide = (slug: string) => ({
  kind: 'SIDE',
  slug,
  nameEn: 'Test side',
  nameVi: 'Món phụ thử',
  descEn: 'A side for tests.',
  descVi: 'Món phụ để thử.',
  priceVnd: 20_000,
  kcal: 90,
});

describe('admin catalog writes on the seeded catalog', () => {
  const schema = useTestSchema();
  let client: CatalogClient;
  const ids = new Map<string, string>();
  const id = (slug: string): string => {
    const found = ids.get(slug);
    if (!found) throw new Error(`No row ${slug}`);
    return found;
  };

  const kcalOf = async (slug: string): Promise<number> =>
    productSchema.parse((await client.get(`/products/${slug}`)).body).kcal;

  const newBowl = (slug: string, recipe: [string, number][]) => ({
    kind: 'SIGNATURE_BOWL',
    slug,
    nameEn: 'Test bowl',
    nameVi: 'Bát thử',
    descEn: 'A bowl for tests.',
    descVi: 'Bát để thử.',
    priceVnd: 120_000,
    recipe: recipe.map(([ingredient, portions]) => ({ ingredientId: id(ingredient), portions })),
  });

  beforeAll(async () => {
    client = await startCatalogApp(schema.prisma, { seeded: true });
    for (const row of await schema.prisma.ingredient.findMany()) ids.set(row.slug, row.id);
    for (const row of await schema.prisma.product.findMany()) ids.set(row.slug, row.id);
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('an ingredient edit changes the kcal of every product that uses it', async () => {
    expect(await kcalOf('classic-salmon')).toBe(843);
    expect(await kcalOf('salmon-tuna-duo')).toBe(890);
    expect(await kcalOf('garden-tofu')).toBe(508);

    const reply = await client.admin('PATCH', `/admin/ingredients/${id('salmon')}`, {
      kcalPerPortion: 200,
    });
    expect(reply.status).toBe(200);
    expect(adminIngredientSchema.parse(reply.body)).toMatchObject({
      id: id('salmon'),
      kcalPerPortion: 200,
      archivedAt: null,
    });

    expect(await kcalOf('classic-salmon')).toBe(883);
    expect(await kcalOf('salmon-tuna-duo')).toBe(910);
    expect(await kcalOf('garden-tofu')).toBe(508);
  });

  it('hides archived rows from public reads and keeps them in admin lists [v1:C9]', async () => {
    const ingredient = await client.admin<AdminIngredientView>(
      'POST',
      `/admin/ingredients/${id('pickled-ginger')}/archive`,
    );
    expect(ingredient.status).toBe(200);
    expect(ingredient.body.archivedAt).not.toBeNull();
    const product = await client.admin<AdminProductView>(
      'POST',
      `/admin/products/${id('gyoza')}/archive`,
    );
    expect(product.status).toBe(200);
    expect(product.body.archivedAt).not.toBeNull();

    const ingredients = await client.get<{ slug: string }[]>('/ingredients');
    expect(ingredients.body.map((row) => row.slug)).not.toContain('pickled-ginger');
    expect(ingredients.body).toHaveLength(19);
    const products = await client.get<{ slug: string }[]>('/products');
    expect(products.body.map((row) => row.slug)).not.toContain('gyoza');
    expect(products.body).toHaveLength(9);

    const archived = await client.get('/products/gyoza');
    expect(archived.status).toBe(404);
    expect(problemSchema.parse(archived.body).code).toBe('NOT_FOUND');

    const adminIngredients = adminIngredientSchema
      .array()
      .parse((await client.admin('GET', '/admin/ingredients')).body);
    expect(adminIngredients.find((row) => row.slug === 'pickled-ginger')?.archivedAt).toBe(
      ingredient.body.archivedAt,
    );
    const adminProducts = adminProductSchema
      .array()
      .parse((await client.admin('GET', '/admin/products')).body);
    expect(adminProducts.find((row) => row.slug === 'gyoza')?.archivedAt).toBe(
      product.body.archivedAt,
    );

    expect(await kcalOf('salmon-tuna-duo')).toBe(910);
  });

  it('archives once: archiving again returns the row unchanged', async () => {
    const first = await client.admin<AdminProductView>(
      'POST',
      `/admin/products/${id('gyoza')}/archive`,
    );
    expect(first.status).toBe(200);
    const again = await client.admin('POST', `/admin/products/${id('gyoza')}/archive`);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
  });

  it('creates rows with UUID v7 ids and answers 201', async () => {
    const ingredient = await client.admin('POST', '/admin/ingredients', newIngredient('yuzu'));
    expect(ingredient.status).toBe(201);
    const created = adminIngredientSchema.parse(ingredient.body);
    expect(created).toMatchObject({ slug: 'yuzu', maxPortions: 3, tags: [], isAvailable: true });
    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    ids.set('yuzu', created.id);

    const side = await client.admin('POST', '/admin/products', newSide('test-side'));
    expect(side.status).toBe(201);
    expect(adminProductSchema.parse(side.body)).toMatchObject({ kcal: 90, recipe: [] });
    ids.set('test-side', adminProductSchema.parse(side.body).id);

    const bowl = await client.admin(
      'POST',
      '/admin/products',
      newBowl('test-bowl', [
        ['rice', 1],
        ['yuzu', 2],
      ]),
    );
    expect(bowl.status).toBe(201);
    expect(adminProductSchema.parse(bowl.body).kcal).toBe(300);
    expect(await kcalOf('test-bowl')).toBe(300);
  });

  it('reads a bowl whose recipe holds an archived and an unavailable ingredient', async () => {
    const created = await client.admin<AdminProductView>(
      'POST',
      '/admin/products',
      newBowl('mixed-bowl', [
        ['rice', 1],
        ['mango', 1],
        ['tuna', 2],
      ]),
    );
    expect(created.status).toBe(201);
    expect(created.body.kcal).toBe(550);
    expect((await client.admin('POST', `/admin/ingredients/${id('mango')}/archive`)).status).toBe(
      200,
    );
    expect(
      (await client.admin('PATCH', `/admin/ingredients/${id('tuna')}`, { isAvailable: false }))
        .status,
    ).toBe(200);

    const reply = await client.get('/products/mixed-bowl');
    expect(reply.status).toBe(200);
    expect(productSchema.parse(reply.body)).toMatchObject({ kcal: 550, isAvailable: true });
    const listed = productSchema.array().parse((await client.get('/products')).body);
    expect(listed.find((row) => row.slug === 'mixed-bowl')?.kcal).toBe(550);
    const admin = adminProductSchema
      .array()
      .parse((await client.admin('GET', '/admin/products')).body);
    expect(admin.find((row) => row.slug === 'mixed-bowl')?.kcal).toBe(550);
  });

  it('replaces a recipe in one write and returns the new kcal', async () => {
    const reply = await client.admin('PATCH', `/admin/products/${id('garden-tofu')}/recipe`, {
      recipe: [
        { ingredientId: id('brown-rice'), portions: 1 },
        { ingredientId: id('tofu'), portions: 1 },
      ],
    });
    expect(reply.status).toBe(200);
    expect(adminProductSchema.parse(reply.body)).toMatchObject({ slug: 'garden-tofu', kcal: 340 });
    expect(await kcalOf('garden-tofu')).toBe(340);

    const failed = await client.admin('PATCH', `/admin/products/${id('garden-tofu')}/recipe`, {
      recipe: [
        { ingredientId: id('rice'), portions: 1 },
        { ingredientId: UNKNOWN_ID, portions: 1 },
      ],
    });
    expect(failed.status).toBe(400);
    expect(await kcalOf('garden-tofu')).toBe(340);
  });

  it('answers a taken slug with 409 SLUG_TAKEN', async () => {
    const ingredient = await client.admin('POST', '/admin/ingredients', newIngredient('rice'));
    expect(ingredient.status).toBe(409);
    expect(problemSchema.parse(ingredient.body).code).toBe('SLUG_TAKEN');
    const product = await client.admin('PATCH', `/admin/products/${id('spicy-tuna')}`, {
      slug: 'classic-salmon',
    });
    expect(product.status).toBe(409);
    expect(problemSchema.parse(product.body).code).toBe('SLUG_TAKEN');
  });

  it('answers an unknown id with 404 NOT_FOUND', async () => {
    for (const [method, path, body] of [
      ['PATCH', `/admin/ingredients/${UNKNOWN_ID}`, { priceVnd: 1 }],
      ['POST', `/admin/ingredients/${UNKNOWN_ID}/archive`, undefined],
      ['PATCH', `/admin/products/${UNKNOWN_ID}`, { priceVnd: 1 }],
      ['PATCH', `/admin/products/${UNKNOWN_ID}/recipe`, { recipe: [] }],
      ['POST', `/admin/products/${UNKNOWN_ID}/archive`, undefined],
    ] as const) {
      const reply = await client.admin(method, path, body);
      if (path.endsWith('/recipe')) {
        expect([400, 404]).toContain(reply.status);
        const problem = problemSchema.parse(reply.body);
        expect(['BAD_REQUEST', 'NOT_FOUND', 'VALIDATION_FAILED']).toContain(problem.code);
      } else {
        expect(reply.status).toBe(404);
        expect(problemSchema.parse(reply.body).code).toBe('NOT_FOUND');
      }
    }
    const recipe = await client.admin('PATCH', `/admin/products/${UNKNOWN_ID}/recipe`, {
      recipe: [{ ingredientId: id('rice'), portions: 1 }],
    });
    expect(recipe.status).toBe(404);
  });

  describe('each parameterised route reaches its own handler [v1:C7]', () => {
    it('GET /products/:slug', async () => {
      const reply = await client.get('/products/spicy-tuna');
      expect(productSchema.parse(reply.body).slug).toBe('spicy-tuna');
    });

    it('PATCH /admin/ingredients/:id, on a seeded row', async () => {
      const reply = await client.admin('PATCH', `/admin/ingredients/${id('cucumber')}`, {
        priceVnd: 6_000,
      });
      expect(reply.status).toBe(200);
      expect(adminIngredientSchema.parse(reply.body)).toMatchObject({
        id: id('cucumber'),
        slug: 'cucumber',
        priceVnd: 6_000,
      });
    });

    it('POST /admin/ingredients/:id/archive', async () => {
      const reply = await client.admin('POST', `/admin/ingredients/${id('yuzu')}/archive`);
      expect(reply.status).toBe(200);
      const row = adminIngredientSchema.parse(reply.body);
      expect(row.slug).toBe('yuzu');
      expect(row.archivedAt).not.toBeNull();
    });

    it('PATCH /admin/products/:id', async () => {
      const reply = await client.admin('PATCH', `/admin/products/${id('miso-soup')}`, {
        kcal: 45,
      });
      expect(reply.status).toBe(200);
      expect(adminProductSchema.parse(reply.body)).toMatchObject({ slug: 'miso-soup', kcal: 45 });
    });

    it('PATCH /admin/products/:id/recipe', async () => {
      const reply = await client.admin('PATCH', `/admin/products/${id('spicy-tuna')}/recipe`, {
        recipe: [
          { ingredientId: id('rice'), portions: 1 },
          { ingredientId: id('shrimp'), portions: 1 },
        ],
      });
      expect(reply.status).toBe(200);
      expect(adminProductSchema.parse(reply.body)).toMatchObject({ slug: 'spicy-tuna', kcal: 340 });
    });

    it('POST /admin/products/:id/archive', async () => {
      const reply = await client.admin('POST', `/admin/products/${id('test-side')}/archive`);
      expect(reply.status).toBe(200);
      const row = adminProductSchema.parse(reply.body);
      expect(row.slug).toBe('test-side');
      expect(row.archivedAt).not.toBeNull();
    });

    it('does not let /products/:slug capture another route', async () => {
      expect((await client.get('/products/admin')).status).toBe(404);
      expect((await client.get('/bowls/quote')).status).toBe(404);
    });
  });
});

describe('admin bodies that break a catalog rule get 400, not a database error', () => {
  const schema = useTestSchema();
  let client: CatalogClient;
  const ids = new Map<string, string>();
  const id = (slug: string): string => {
    const found = ids.get(slug);
    if (!found) throw new Error(`No row ${slug}`);
    return found;
  };
  const bowl = (recipe: unknown) => ({
    ...newSide('bad-bowl'),
    kind: 'SIGNATURE_BOWL',
    kcal: undefined,
    recipe,
  });

  beforeAll(async () => {
    client = await startCatalogApp(schema.prisma, { seeded: true });
    for (const row of await schema.prisma.ingredient.findMany()) ids.set(row.slug, row.id);
    for (const row of await schema.prisma.product.findMany()) ids.set(row.slug, row.id);
    await schema.prisma.ingredient.update({
      where: { slug: 'mango' },
      data: { archivedAt: new Date() },
    });
  });

  afterAll(async () => {
    await client.app.close();
  });

  const cases: [
    name: string,
    method: string,
    path: () => string,
    body: () => unknown,
    paths: string[],
  ][] = [
    [
      'ingredient kcal below 0',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), kcalPerPortion: -1 }),
      ['kcalPerPortion'],
    ],
    [
      'ingredient kcal above int4',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), kcalPerPortion: 2_147_483_648 }),
      ['kcalPerPortion'],
    ],
    [
      'ingredient kcal not an integer',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), kcalPerPortion: 1.5 }),
      ['kcalPerPortion'],
    ],
    [
      'ingredient price below 0',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), priceVnd: -1 }),
      ['priceVnd'],
    ],
    [
      'ingredient price above int4',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), priceVnd: 2_147_483_648 }),
      ['priceVnd'],
    ],
    [
      'ingredient grams of 0',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), portionGrams: 0 }),
      ['portionGrams'],
    ],
    [
      'ingredient maxPortions 0',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), maxPortions: 0 }),
      ['maxPortions'],
    ],
    [
      'ingredient maxPortions 6',
      'POST',
      () => '/admin/ingredients',
      () => ({ ...newIngredient('a'), maxPortions: 6 }),
      ['maxPortions'],
    ],
    [
      'ingredient slug with capitals and spaces',
      'POST',
      () => '/admin/ingredients',
      () => newIngredient('Bad Slug'),
      ['slug'],
    ],
    [
      'ingredient PATCH grams of 0',
      'PATCH',
      () => `/admin/ingredients/${id('rice')}`,
      () => ({ portionGrams: 0 }),
      ['portionGrams'],
    ],
    [
      'ingredient PATCH maxPortions 6',
      'PATCH',
      () => `/admin/ingredients/${id('rice')}`,
      () => ({ maxPortions: 6 }),
      ['maxPortions'],
    ],
    [
      'ingredient PATCH kcal below 0',
      'PATCH',
      () => `/admin/ingredients/${id('rice')}`,
      () => ({ kcalPerPortion: -1 }),
      ['kcalPerPortion'],
    ],
    [
      'side without kcal',
      'POST',
      () => '/admin/products',
      () => ({ ...newSide('a'), kcal: undefined }),
      ['kcal'],
    ],
    [
      'side with kcal below 0',
      'POST',
      () => '/admin/products',
      () => ({ ...newSide('a'), kcal: -1 }),
      ['kcal'],
    ],
    [
      'side with a recipe',
      'POST',
      () => '/admin/products',
      () => ({ ...newSide('a'), recipe: [{ ingredientId: id('rice'), portions: 1 }] }),
      ['recipe'],
    ],
    [
      'product price below 0',
      'POST',
      () => '/admin/products',
      () => ({ ...newSide('a'), priceVnd: -1 }),
      ['priceVnd'],
    ],
    [
      'bowl with kcal',
      'POST',
      () => '/admin/products',
      () => ({ ...bowl([{ ingredientId: id('rice'), portions: 1 }]), kcal: 100 }),
      ['kcal'],
    ],
    ['bowl without recipe', 'POST', () => '/admin/products', () => bowl(undefined), ['recipe']],
    ['bowl with an empty recipe', 'POST', () => '/admin/products', () => bowl([]), ['recipe']],
    [
      'bowl with 0 portions',
      'POST',
      () => '/admin/products',
      () => bowl([{ ingredientId: id('rice'), portions: 0 }]),
      ['recipe.0.portions'],
    ],
    [
      'bowl with 6 portions',
      'POST',
      () => '/admin/products',
      () => bowl([{ ingredientId: id('rice'), portions: 6 }]),
      ['recipe.0.portions'],
    ],
    [
      'bowl with an unknown ingredient',
      'POST',
      () => '/admin/products',
      () =>
        bowl([
          { ingredientId: id('rice'), portions: 1 },
          { ingredientId: UNKNOWN_ID, portions: 1 },
        ]),
      ['recipe.1.ingredientId'],
    ],
    [
      'bowl with an archived ingredient',
      'POST',
      () => '/admin/products',
      () => bowl([{ ingredientId: id('mango'), portions: 1 }]),
      ['recipe.0.ingredientId'],
    ],
    [
      'product PATCH kind',
      'PATCH',
      () => `/admin/products/${id('miso-soup')}`,
      () => ({ kind: 'SIGNATURE_BOWL' }),
      ['kind'],
    ],
    [
      'product PATCH price above int4',
      'PATCH',
      () => `/admin/products/${id('miso-soup')}`,
      () => ({ priceVnd: 2_147_483_648 }),
      ['priceVnd'],
    ],
    [
      'side PATCH kcal null',
      'PATCH',
      () => `/admin/products/${id('miso-soup')}`,
      () => ({ kcal: null }),
      ['kcal'],
    ],
    [
      'seeded bowl PATCH kcal 100',
      'PATCH',
      () => `/admin/products/${id('classic-salmon')}`,
      () => ({ kcal: 100 }),
      ['kcal'],
    ],
    [
      'recipe with a duplicate ingredient',
      'PATCH',
      () => `/admin/products/${id('classic-salmon')}/recipe`,
      () => ({
        recipe: [
          { ingredientId: id('rice'), portions: 1 },
          { ingredientId: id('rice'), portions: 2 },
        ],
      }),
      ['recipe.1.ingredientId'],
    ],
    [
      'recipe with 21 ingredients',
      'PATCH',
      () => `/admin/products/${id('classic-salmon')}/recipe`,
      () => ({
        recipe: [...ids.values()]
          .slice(0, 21)
          .map((ingredientId) => ({ ingredientId, portions: 1 })),
      }),
      ['recipe'],
    ],
    [
      'recipe with an archived ingredient',
      'PATCH',
      () => `/admin/products/${id('classic-salmon')}/recipe`,
      () => ({
        recipe: [
          { ingredientId: id('rice'), portions: 1 },
          { ingredientId: id('mango'), portions: 1 },
        ],
      }),
      ['recipe.1.ingredientId'],
    ],
  ];

  it.each(cases)('%s', async (_name, method, path, body, paths) => {
    const reply = await client.admin(method, path(), body());
    expect(reply.status).toBe(400);
    const problem = problemSchema.parse(reply.body);
    expect(problem.code).toBe('VALIDATION_FAILED');
    expect(problem.errors?.map((error) => error.path)).toEqual(paths);
  });

  it('rejects kcal on a seeded bowl with a custom error at kcal', async () => {
    const reply = await client.admin('PATCH', `/admin/products/${id('classic-salmon')}`, {
      kcal: 100,
    });
    expect(problemSchema.parse(reply.body).errors).toEqual([{ path: 'kcal', code: 'custom' }]);
    expect(productSchema.parse((await client.get('/products/classic-salmon')).body).kcal).toBe(843);
  });

  it('answers a recipe for a side with 400 BAD_REQUEST', async () => {
    const reply = await client.admin('PATCH', `/admin/products/${id('miso-soup')}/recipe`, {
      recipe: [{ ingredientId: id('rice'), portions: 1 }],
    });
    expect(reply.status).toBe(400);
    expect(problemSchema.parse(reply.body).code).toBe('BAD_REQUEST');
  });

  it('left every seeded product as it was', async () => {
    const products = productSchema.array().parse((await client.get('/products')).body);
    expect(products).toHaveLength(10);
    expect(products.find((row) => row.slug === 'miso-soup')?.kcal).toBe(40);
  });
});
