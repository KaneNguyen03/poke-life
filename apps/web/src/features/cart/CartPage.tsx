import { MAX_LINE_QUANTITY, type IngredientView, type ProductView } from '@poke-life/contracts';
import { INGREDIENT_CATEGORIES, quoteBowl, type BowlQuote } from '@poke-life/domain';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { ingredientsQuery } from '../bowl-builder/BowlBuilderPage.js';
import { RemoveButton, Stepper } from '../bowl-builder/controls.js';
import { localName, useViolationText } from '../bowl-builder/violations.js';
import { menuQuery } from '../menu/MenuPage.js';
import { lineKey, useCart, type CartLine } from './cart-store.js';

export interface Catalog {
  ingredients: readonly IngredientView[];
  products: readonly ProductView[];
}

type LineQuote =
  BowlQuote | { ok: false; problem: 'cart.productMissing' | 'cart.productUnavailable' };

export function quoteLine(line: CartLine, { ingredients, products }: Catalog): LineQuote {
  if (line.kind === 'CUSTOM_BOWL') return quoteBowl(ingredients, line.selection);
  const product = products.find((each) => each.id === line.productId);
  if (!product) return { ok: false, problem: 'cart.productMissing' };
  if (!product.isAvailable) return { ok: false, problem: 'cart.productUnavailable' };
  return { ok: true, kcal: product.kcal, priceVnd: product.priceVnd };
}

interface LineActions {
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
}

function CartLineItem({
  line,
  quote,
  catalog,
  onQuantity,
  onRemove,
}: { line: CartLine; quote: LineQuote; catalog: Catalog } & LineActions) {
  const { t, locale } = useI18n();
  const { byId, nameOf, say } = useViolationText(catalog.ingredients);
  const key = lineKey(line);
  const rank = (id: string) => {
    const category = byId.get(id)?.category;
    return category ? INGREDIENT_CATEGORIES.indexOf(category) : INGREDIENT_CATEGORIES.length;
  };
  const product =
    line.kind === 'PRODUCT' ? catalog.products.find((each) => each.id === line.productId) : null;
  const title =
    line.kind === 'CUSTOM_BOWL'
      ? t('cart.customBowl')
      : product
        ? localName(product, locale)
        : t('cart.removedItem');
  const problems = quote.ok
    ? []
    : 'problem' in quote
      ? [t(quote.problem)]
      : quote.violations.map(say);

  return (
    <li
      data-testid="cart-line"
      data-kind={line.kind}
      data-ok={quote.ok}
      className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 data-field="name" className="text-lg font-semibold">
          {title}
        </h2>
        {quote.ok ? (
          <p className="flex items-baseline gap-3 text-sm">
            <span className="text-muted">
              <span data-field="kcal">{formatKcal(quote.kcal, locale)}</span> {t('cart.each')}
            </span>
            <span data-field="price" className="text-base font-semibold">
              {formatVnd(quote.priceVnd * line.quantity, locale)}
            </span>
          </p>
        ) : (
          <p data-field="excluded" className="text-sm text-muted">
            {t('cart.excluded')}
          </p>
        )}
      </div>
      {line.kind === 'CUSTOM_BOWL' ? (
        <ul data-field="ingredients" className="text-sm text-muted">
          {line.selection
            .toSorted((a, b) => rank(a.ingredientId) - rank(b.ingredientId))
            .map((item, index) => (
              <li key={`${item.ingredientId}*${index}`}>
                {nameOf(item.ingredientId)} × {item.portions}
              </li>
            ))}
        </ul>
      ) : null}
      {problems.map((problem, index) => (
        <p key={index} data-field="problem" className="text-sm font-medium text-danger">
          {problem}
        </p>
      ))}
      <div className="flex items-center justify-between gap-3">
        <Stepper
          count={line.quantity}
          max={MAX_LINE_QUANTITY}
          field="quantity"
          lessLabel={t('cart.less', { name: title })}
          moreLabel={t('cart.more', { name: title })}
          onLess={() => {
            onQuantity(key, line.quantity - 1);
          }}
          onMore={() => {
            onQuantity(key, line.quantity + 1);
          }}
        />
        <RemoveButton
          label={t('cart.remove')}
          accessibleName={t('cart.removeNamed', { name: title })}
          onRemove={() => {
            onRemove(key);
          }}
        />
      </div>
    </li>
  );
}

export function CartView({
  lines,
  catalog,
  onQuantity,
  onRemove,
}: { lines: readonly CartLine[]; catalog: Catalog } & LineActions) {
  const { t, locale } = useI18n();
  const quoted = lines.map((line) => ({ line, quote: quoteLine(line, catalog) }));
  const subtotal = quoted.reduce(
    (sum, { line, quote }) => (quote.ok ? sum + quote.priceVnd * line.quantity : sum),
    0,
  );
  return (
    <>
      <ul className="flex flex-col gap-3">
        {quoted.map(({ line, quote }) => (
          <CartLineItem
            key={lineKey(line)}
            line={line}
            quote={quote}
            catalog={catalog}
            onQuantity={onQuantity}
            onRemove={onRemove}
          />
        ))}
      </ul>
      <p
        aria-live="polite"
        className="flex items-baseline justify-between gap-3 text-lg font-semibold"
      >
        <span>{t('cart.subtotal')}</span>
        <span data-testid="cart-subtotal">{formatVnd(subtotal, locale)}</span>
      </p>
    </>
  );
}

export function CartContents({ lines }: { lines: readonly CartLine[] }) {
  const { t } = useI18n();
  const customer = clientFor('customer');
  const ingredients = useQuery(ingredientsQuery(customer));
  const products = useQuery(menuQuery(customer));
  const setQuantity = useCart((state) => state.setQuantity);
  const removeLine = useCart((state) => state.removeLine);
  const failed = (ingredients.isError && !ingredients.data) || (products.isError && !products.data);

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-4xl font-semibold tracking-tight">{t('cart.title')}</h1>
      {lines.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-muted">{t('cart.empty')}</p>
          <Link className={buttonClass()} to="/build">
            {t('nav.build')}
          </Link>
        </div>
      ) : ingredients.data && products.data ? (
        <>
          <CartView
            lines={lines}
            catalog={{ ingredients: ingredients.data, products: products.data }}
            onQuantity={setQuantity}
            onRemove={removeLine}
          />
          <Link className={`${buttonClass()} self-end`} to="/checkout">
            {t('cart.checkout')}
          </Link>
        </>
      ) : (
        <p role={failed ? 'alert' : 'status'} className="text-muted">
          {t(failed ? 'errors.generic' : 'cart.loading')}
        </p>
      )}
    </section>
  );
}

export function CartPage() {
  return <CartContents lines={useCart((state) => state.lines)} />;
}
