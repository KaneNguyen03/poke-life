import {
  DELIVERY_FEE_VND,
  INT4_MAX,
  type ErrorCode,
  type IngredientView,
  type OrderLineInput,
  type OrderTotals,
  type ProductView,
} from '@poke-life/contracts';
import { quoteBowl } from '@poke-life/domain';
import { AppError, type FieldError } from '../../common/app-error.js';

export const CUSTOM_BOWL_NAMES = { nameEn: 'Custom bowl', nameVi: 'Bát tự chọn' } as const;

export interface LineSnapshot {
  kind: 'PRODUCT' | 'CUSTOM_BOWL';
  productId: string | null;
  nameEn: string;
  nameVi: string;
  unitPriceVnd: number;
  unitKcal: number;
  quantity: number;
}

export interface LineIngredientSnapshot {
  ingredientId: string;
  portions: number;
  kcalPerPortion: number;
  priceVnd: number;
}

export interface PricedLine {
  snapshot: LineSnapshot;
  ingredients: LineIngredientSnapshot[];
}

export interface PricedOrder {
  lines: PricedLine[];
  totals: OrderTotals;
}

const REFUSALS = {
  invalid: { code: 'VALIDATION_FAILED', detail: 'Some order lines are invalid.' },
  ingredientUnavailable: {
    code: 'INGREDIENT_UNAVAILABLE',
    detail: 'A custom bowl has an ingredient that is unavailable.',
  },
  productUnavailable: { code: 'PRODUCT_UNAVAILABLE', detail: 'A product is unavailable.' },
} as const satisfies Record<string, { code: ErrorCode; detail: string }>;
type Refusal = keyof typeof REFUSALS;

type LineResult =
  { ok: true; line: PricedLine } | { ok: false; refusal: Refusal; errors: FieldError[] };

type ProductLineInput = Extract<OrderLineInput, { kind: 'PRODUCT' }>;
type BowlLineInput = Extract<OrderLineInput, { kind: 'CUSTOM_BOWL' }>;

function priceProduct(
  input: ProductLineInput,
  path: string,
  product: ProductView | undefined,
): LineResult {
  if (!product)
    return { ok: false, refusal: 'invalid', errors: [{ path, code: 'UNKNOWN_PRODUCT' }] };
  if (!product.isAvailable)
    return {
      ok: false,
      refusal: 'productUnavailable',
      errors: [{ path, code: 'UNAVAILABLE_PRODUCT' }],
    };
  const snapshot: LineSnapshot = {
    kind: 'PRODUCT',
    productId: product.id,
    nameEn: product.nameEn,
    nameVi: product.nameVi,
    unitPriceVnd: product.priceVnd,
    unitKcal: product.kcal,
    quantity: input.quantity,
  };
  return { ok: true, line: { snapshot, ingredients: [] } };
}

function priceBowl(input: BowlLineInput, path: string, catalog: IngredientView[]): LineResult {
  const quote = quoteBowl(catalog, input.selection);
  if (!quote.ok) {
    const errors = quote.violations.map((violation) => ({ path, code: violation.code }));
    const onlyUnavailable = quote.violations.every((v) => v.code === 'UNAVAILABLE_INGREDIENT');
    return { ok: false, refusal: onlyUnavailable ? 'ingredientUnavailable' : 'invalid', errors };
  }
  const portionsById = new Map(input.selection.map((item) => [item.ingredientId, item.portions]));
  const ingredients = catalog.flatMap((ingredient): LineIngredientSnapshot[] => {
    const portions = portionsById.get(ingredient.id);
    if (portions === undefined) return [];
    const { kcalPerPortion, priceVnd } = ingredient;
    return [{ ingredientId: ingredient.id, portions, kcalPerPortion, priceVnd }];
  });
  const snapshot: LineSnapshot = {
    kind: 'CUSTOM_BOWL',
    productId: null,
    ...CUSTOM_BOWL_NAMES,
    unitPriceVnd: quote.priceVnd,
    unitKcal: quote.kcal,
    quantity: input.quantity,
  };
  return { ok: true, line: { snapshot, ingredients } };
}

function sumOf(lines: PricedLine[], unit: (line: LineSnapshot) => number): number {
  return lines.reduce((sum, { snapshot }) => sum + unit(snapshot) * snapshot.quantity, 0);
}

export function priceOrder(
  inputs: OrderLineInput[],
  catalog: IngredientView[],
  products: ReadonlyMap<string, ProductView>,
): PricedOrder {
  const results = inputs.map((input, index) =>
    input.kind === 'PRODUCT'
      ? priceProduct(input, `lines.${index}.productId`, products.get(input.productId))
      : priceBowl(input, `lines.${index}`, catalog),
  );
  for (const [refusal, { code, detail }] of Object.entries(REFUSALS)) {
    const errors = results.flatMap((r) => (!r.ok && r.refusal === refusal ? r.errors : []));
    if (errors.length > 0) throw new AppError(code, detail, { errors });
  }
  const lines = results.flatMap((result) => (result.ok ? [result.line] : []));
  const subtotalVnd = sumOf(lines, (line) => line.unitPriceVnd);
  const totals: OrderTotals = {
    subtotalVnd,
    deliveryFeeVnd: DELIVERY_FEE_VND,
    totalVnd: subtotalVnd + DELIVERY_FEE_VND,
    totalKcal: sumOf(lines, (line) => line.unitKcal),
  };
  if (totals.totalVnd > INT4_MAX || totals.totalKcal > INT4_MAX)
    throw new AppError('VALIDATION_FAILED', 'The order is too large.', {
      errors: [{ path: 'lines', code: 'too_big' }],
    });
  return { lines, totals };
}
