import { bowlQuoteSchema, ingredientSchema, type IngredientView } from '@poke-life/contracts';
import { quoteBowl, type Selection } from '@poke-life/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestSchema } from '../setup/test-schema.js';
import { startCatalogApp, type CatalogClient } from './catalog-client.js';

type Expected =
  | { ok: true; kcal: number; priceVnd: number }
  | { ok: false; violations: [code: string, subject: string][] };

interface Case {
  name: string;
  selection: [slug: string, portions: number][];
  expected: Expected;
}

const CASES: Case[] = [
  {
    name: 'a valid bowl: rice 1, salmon 2, edamame 1, shoyu 1',
    selection: [
      ['rice', 1],
      ['salmon', 2],
      ['edamame', 1],
      ['shoyu', 1],
    ],
    expected: { ok: true, kcal: 705, priceVnd: 145_000 },
  },
  {
    name: 'an archived ingredient',
    selection: [
      ['rice', 1],
      ['salmon', 1],
      ['mango', 1],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['UNKNOWN_INGREDIENT', 'mango']] },
  },
  {
    name: 'an unavailable ingredient',
    selection: [
      ['rice', 1],
      ['tuna', 1],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['UNAVAILABLE_INGREDIENT', 'tuna']] },
  },
  {
    name: 'a duplicate ingredient',
    selection: [
      ['rice', 1],
      ['salmon', 1],
      ['salmon', 1],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['DUPLICATE_INGREDIENT', 'salmon']] },
  },
  {
    name: '0 portions',
    selection: [
      ['rice', 1],
      ['salmon', 0],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['INVALID_PORTIONS', 'salmon']] },
  },
  {
    name: '6 portions',
    selection: [
      ['rice', 1],
      ['salmon', 6],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['INVALID_PORTIONS', 'salmon']] },
  },
  {
    name: 'no base',
    selection: [
      ['salmon', 1],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['TOO_FEW', 'BASE']] },
  },
  {
    name: 'two bases',
    selection: [
      ['rice', 1],
      ['brown-rice', 1],
      ['salmon', 1],
      ['shoyu', 1],
    ],
    expected: { ok: false, violations: [['TOO_MANY', 'BASE']] },
  },
];

describe('POST /bowls/quote equals quoteBowl over the public ingredients', () => {
  const schema = useTestSchema();
  let client: CatalogClient;
  let ingredients: IngredientView[];
  const idOf = new Map<string, string>();
  const slugOf = new Map<string, string>();

  beforeAll(async () => {
    client = await startCatalogApp(schema.prisma, { seeded: true });
    await schema.prisma.ingredient.update({
      where: { slug: 'mango' },
      data: { archivedAt: new Date() },
    });
    await schema.prisma.ingredient.update({
      where: { slug: 'tuna' },
      data: { isAvailable: false },
    });
    for (const row of await schema.prisma.ingredient.findMany()) {
      idOf.set(row.slug, row.id);
      slugOf.set(row.id, row.slug);
    }
    const reply = await client.get('/ingredients');
    ingredients = ingredientSchema.array().parse(reply.body);
  });

  afterAll(async () => {
    await client.app.close();
  });

  it('serves no archived ingredient and keeps the unavailable one', () => {
    expect(ingredients.map((i) => i.slug)).not.toContain('mango');
    expect(ingredients.find((i) => i.slug === 'tuna')?.isAvailable).toBe(false);
  });

  it.each(CASES)('$name', async ({ selection, expected }) => {
    const body: Selection[] = selection.map(([slug, portions]) => ({
      ingredientId: idOf.get(slug) ?? slug,
      portions,
    }));
    const reply = await client.call('POST', '/bowls/quote', { body: { selection: body } });
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual(quoteBowl(ingredients, body));

    const quote = bowlQuoteSchema.parse(reply.body);
    if (expected.ok) {
      expect(quote).toEqual(expected);
      return;
    }
    expect(quote.ok).toBe(false);
    const violations = quote.ok ? [] : quote.violations;
    expect(
      violations.map((v) => [
        v.code,
        'ingredientId' in v ? slugOf.get(v.ingredientId) : v.category,
      ]),
    ).toEqual(expected.violations);
  });

  it('rejects a selection that is not a list of ids and integers with 400', async () => {
    for (const selection of [
      [{ ingredientId: 'rice', portions: 1 }],
      [{ ingredientId: idOf.get('rice'), portions: 1.5 }],
      Array.from({ length: 21 }, () => ({ ingredientId: idOf.get('rice'), portions: 1 })),
    ]) {
      const reply = await client.call('POST', '/bowls/quote', { body: { selection } });
      expect(reply.status).toBe(400);
    }
  });
});
